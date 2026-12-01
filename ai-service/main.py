import json
import os
import tempfile
import time
from contextlib import asynccontextmanager
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from curriculum import MODULES
from db import get_connection, get_paths
from mentor_engine import generate_mentor_response
from growth_analytics import analyze_seller_growth, build_goal_action_plan
from image_studio import BACKGROUND_STYLES, process_product_photo
from visual_search import index_all_product_embeddings, search_similar_products
from content_pricing import calculate_smart_price, generate_product_listing
from voice_shopping import process_voice_shopping


def log_ai_usage(user_id: int | None, module_name: str, action: str, language: str, engine_mode: str, start_ts: float):
    latency_ms = int((time.time() - start_ts) * 1000)
    try:
        conn = get_connection()
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO ai_usage_logs (user_id, module_name, action, language, engine_mode, latency_ms) VALUES (%s, %s, %s, %s, %s, %s)",
                (user_id, module_name, action, language, engine_mode, latency_ms),
            )
        conn.close()
    except Exception:
        pass


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        res = index_all_product_embeddings()
        print(f"SheTrade Python AI Service indexed {res['indexed_products']} product visual embeddings.")
    except Exception as e:
        print("Initial embedding index skipped:", e)
    yield


app = FastAPI(title="SheTrade Python AI Service", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5001", "http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"success": True, "service": "shetrade-python-ai", "status": "ok"}


# --- Phase 1 & 2: AI Business Mentor & Curriculum ---
class MentorChatReq(BaseModel):
    user_id: int | None = None
    session_id: str | None = None
    message: str
    language: str = "en"


class ProgressReq(BaseModel):
    user_id: int
    module_id: int
    module_slug: str
    level: str = "beginner"
    completed: bool = True
    quiz_score: int = 0
    exercise_notes: str = ""


@app.get("/ai/mentor/curriculum")
def get_curriculum(user_id: int | None = None):
    progress_map = {}
    if user_id:
        conn = get_connection()
        try:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT module_id, completed, quiz_score, exercise_notes, completed_at FROM mentor_learning_progress WHERE user_id = %s",
                    (user_id,),
                )
                for row in cur.fetchall():
                    progress_map[int(row["module_id"])] = {
                        "completed": bool(row["completed"]),
                        "quiz_score": int(row["quiz_score"] or 0),
                        "exercise_notes": row["exercise_notes"] or "",
                        "completed_at": str(row["completed_at"]) if row["completed_at"] else None,
                    }
        finally:
            conn.close()

    enriched = []
    for mod in MODULES:
        enriched.append({**mod, "progress": progress_map.get(mod["id"], {"completed": False, "quiz_score": 0, "exercise_notes": ""})})
    completed_count = sum(1 for m in enriched if m["progress"]["completed"])
    return {"success": True, "modules": enriched, "completed_count": completed_count, "total_count": len(enriched)}


@app.post("/ai/mentor/progress")
def save_progress(body: ProgressReq):
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO mentor_learning_progress (user_id, module_id, module_slug, level, completed, quiz_score, exercise_notes, completed_at)
                VALUES (%s, %s, %s, %s, %s, %s, %s, IF(%s = 1, NOW(), NULL))
                ON DUPLICATE KEY UPDATE
                  completed = VALUES(completed),
                  quiz_score = GREATEST(quiz_score, VALUES(quiz_score)),
                  exercise_notes = COALESCE(NULLIF(VALUES(exercise_notes), ''), exercise_notes),
                  completed_at = IF(VALUES(completed) = 1, COALESCE(completed_at, NOW()), completed_at)
                """,
                (body.user_id, body.module_id, body.module_slug, body.level, 1 if body.completed else 0, body.quiz_score, body.exercise_notes, 1 if body.completed else 0),
            )
    finally:
        conn.close()
    return {"success": True, "message": "Learning progress saved."}


@app.get("/ai/mentor/history")
def get_mentor_history(user_id: int | None = None, session_id: str | None = None):
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            if user_id:
                cur.execute(
                    "SELECT id, language, role, message, topic, engine_mode, created_at FROM mentor_conversations WHERE user_id = %s ORDER BY id ASC LIMIT 50",
                    (user_id,),
                )
            elif session_id:
                cur.execute(
                    "SELECT id, language, role, message, topic, engine_mode, created_at FROM mentor_conversations WHERE session_id = %s ORDER BY id ASC LIMIT 50",
                    (session_id,),
                )
            else:
                return {"success": True, "messages": []}
            rows = cur.fetchall()
            for r in rows:
                r["created_at"] = str(r["created_at"])
            return {"success": True, "messages": rows}
    finally:
        conn.close()


@app.delete("/ai/mentor/history")
def clear_mentor_history(user_id: int | None = None, session_id: str | None = None):
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            if user_id:
                cur.execute("DELETE FROM mentor_conversations WHERE user_id = %s", (user_id,))
            elif session_id:
                cur.execute("DELETE FROM mentor_conversations WHERE session_id = %s", (session_id,))
    finally:
        conn.close()
    return {"success": True, "message": "Conversation cleared."}


@app.post("/ai/mentor/chat")
async def mentor_chat(body: MentorChatReq):
    t0 = time.time()
    if not body.message.strip():
        raise HTTPException(status_code=400, detail="Please enter a question.")

    history = []
    if body.user_id or body.session_id:
        hist_res = get_mentor_history(body.user_id, body.session_id)
        history = hist_res.get("messages", [])

    ai_res = await generate_mentor_response(body.message, body.language, history)

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO mentor_conversations (user_id, session_id, language, role, message, topic, engine_mode) VALUES (%s, %s, %s, 'user', %s, %s, %s)",
                (body.user_id, body.session_id, ai_res["language"], body.message.strip(), ai_res["topic"], ai_res["engine_mode"]),
            )
            cur.execute(
                "INSERT INTO mentor_conversations (user_id, session_id, language, role, message, topic, engine_mode) VALUES (%s, %s, %s, 'assistant', %s, %s, %s)",
                (body.user_id, body.session_id, ai_res["language"], ai_res["reply"], ai_res["topic"], ai_res["engine_mode"]),
            )
    finally:
        conn.close()

    log_ai_usage(body.user_id, "business_mentor", "chat", ai_res["language"], ai_res["engine_mode"], t0)
    return {"success": True, **ai_res}


# --- Phase 3: AI Business Growth Assistant ---
class GoalCreateReq(BaseModel):
    seller_id: int
    goal_type: str
    title: str
    target_value: float
    target_date: str | None = None


@app.get("/ai/growth/{seller_id}")
def get_growth_dashboard(seller_id: int):
    t0 = time.time()
    report = analyze_seller_growth(seller_id)
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO business_growth_reports (seller_id, report_json, recommendations_json, is_preliminary) VALUES (%s, %s, %s, %s)",
                (seller_id, json.dumps(report["metrics"]), json.dumps(report["recommendations"]), 1 if report["is_preliminary"] else 0),
            )
    finally:
        conn.close()
    log_ai_usage(seller_id, "growth_assistant", "analyze", "en", "pandas_mysql_analytics", t0)
    return {"success": True, **report}


@app.post("/ai/growth/goals")
def create_growth_goal(body: GoalCreateReq):
    plan = build_goal_action_plan(body.goal_type, body.title, body.target_value)
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO business_goals (seller_id, goal_type, title, target_value, current_value, target_date, status, action_plan_json)
                VALUES (%s, %s, %s, %s, 0, %s, 'active', %s)
                """,
                (body.seller_id, body.goal_type, body.title.strip(), body.target_value, body.target_date or None, json.dumps(plan)),
            )
            goal_id = cur.lastrowid
    finally:
        conn.close()
    return {"success": True, "goal_id": goal_id, "action_plan": plan}


@app.delete("/ai/growth/goals/{seller_id}/{goal_id}")
def delete_growth_goal(seller_id: int, goal_id: int):
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM business_goals WHERE id = %s AND seller_id = %s", (goal_id, seller_id))
    finally:
        conn.close()
    return {"success": True, "message": "Goal removed."}


# --- Phase 4: AI Product Photo Studio ---
@app.get("/ai/photo-studio/styles")
def get_photo_styles():
    return {
        "success": True,
        "styles": [{"id": k, "label": v["label"]} for k, v in BACKGROUND_STYLES.items()],
        "external_ai_configured": bool(os.getenv("REMOVEBG_API_KEY", "").strip()),
    }


@app.post("/ai/photo-studio/enhance")
async def enhance_photo(
    seller_id: int = Form(...),
    background_style: str = Form("premium_studio"),
    enhance_lighting: bool = Form(True),
    remove_bg: bool = Form(True),
    product_id: int | None = Form(None),
    image: UploadFile = File(...),
):
    t0 = time.time()
    raw = await image.read()
    if len(raw) > 8 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image must be under 8 MB.")

    paths = get_paths()
    uploads_dir = str(paths["server_uploads"])
    os.makedirs(uploads_dir, exist_ok=True)

    orig_name = f"orig-{seller_id}-{int(time.time() * 1000)}.jpg"
    orig_path = os.path.join(uploads_dir, orig_name)
    with open(orig_path, "wb") as f:
        f.write(raw)

    result = process_product_photo(
        input_path=orig_path,
        output_dir=uploads_dir,
        background_style=background_style,
        enhance_lighting=enhance_lighting,
        remove_bg=remove_bg,
    )

    orig_rel = f"/uploads/{orig_name}"
    enh_rel = f"/uploads/{result['filename']}"

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO product_image_history (seller_id, product_id, original_path, enhanced_path, background_style, engine_mode)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (seller_id, product_id, orig_rel, enh_rel, result["background_style"], result["engine_mode"]),
            )
            hist_id = cur.lastrowid
    finally:
        conn.close()

    log_ai_usage(seller_id, "photo_studio", "enhance", "en", result["engine_mode"], t0)
    return {
        "success": True,
        "history_id": hist_id,
        "original_path": orig_rel,
        "enhanced_path": enh_rel,
        **result,
    }


@app.get("/ai/photo-studio/history/{seller_id}")
def get_photo_history(seller_id: int):
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT * FROM product_image_history WHERE seller_id = %s ORDER BY id DESC LIMIT 20",
                (seller_id,),
            )
            rows = cur.fetchall()
            for r in rows:
                r["created_at"] = str(r["created_at"])
            return {"success": True, "history": rows}
    finally:
        conn.close()


# --- Phase 5: AI Voice Shopping ---
class VoiceShoppingReq(BaseModel):
    query: str
    language: str = "en"
    context_product_ids: list[int] = []
    user_id: int | None = None


@app.post("/ai/voice-shopping")
def voice_shopping(body: VoiceShoppingReq):
    t0 = time.time()
    if not body.query.strip():
        raise HTTPException(status_code=400, detail="Please say or type what you are looking for.")
    res = process_voice_shopping(body.query, body.language, body.context_product_ids)
    log_ai_usage(body.user_id, "voice_shopping", res["action"], res["language"], "mysql_intent_search", t0)
    return {"success": True, **res}


# --- Phase 6: Visual Image Search ---
@app.post("/ai/visual-search/reindex")
def reindex_embeddings():
    res = index_all_product_embeddings()
    return {"success": True, **res}


@app.post("/ai/visual-search")
async def visual_search(
    sort_by: str = Form("relevance"),
    image: UploadFile = File(...),
):
    t0 = time.time()
    raw = await image.read()
    if len(raw) > 8 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image must be under 8 MB.")
    res = search_similar_products(raw, sort_by=sort_by, limit=8)
    log_ai_usage(None, "visual_search", "search", "en", res["analysis"]["model_name"], t0)
    return {"success": True, **res}


# --- Phase 7: Description Generator & Smart Pricing ---
class DescriptionReq(BaseModel):
    product_name: str
    category: str
    materials: str = ""
    colour: str = ""
    features: str = ""
    user_id: int | None = None


class SmartPriceReq(BaseModel):
    category: str
    material_cost: float = 0
    packaging_cost: float = 0
    labour_cost: float = 0
    other_expenses: float = 0
    desired_margin_pct: float = 35
    user_id: int | None = None


@app.post("/ai/description-generator")
async def description_generator(body: DescriptionReq):
    t0 = time.time()
    res = await generate_product_listing(
        body.product_name, body.category, body.materials, body.colour, body.features
    )
    log_ai_usage(body.user_id, "description_generator", "generate", "en", res["engine_mode"], t0)
    return {"success": True, **res}


@app.post("/ai/smart-pricing")
def smart_pricing(body: SmartPriceReq):
    t0 = time.time()
    res = calculate_smart_price(
        body.category,
        body.material_cost,
        body.packaging_cost,
        body.labour_cost,
        body.other_expenses,
        body.desired_margin_pct,
    )
    log_ai_usage(body.user_id, "smart_pricing", "calculate", "en", "cost_margin_mysql_benchmark", t0)
    return {"success": True, **res}
