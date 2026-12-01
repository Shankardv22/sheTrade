import os
import re
import httpx

SUPPORTED_LANGUAGES = {"en", "kn", "hi"}


def detect_language(text: str, selected_lang: str = "en") -> str:
    """Respect selected language unless the user directly writes in Kannada or Hindi script."""
    if re.search(r"[\u0C80-\u0CFF]", text or ""):
        return "kn"
    if re.search(r"[\u0900-\u097F]", text or ""):
        return "hi"
    return selected_lang if selected_lang in SUPPORTED_LANGUAGES else "en"


def _extract_product_focus(text: str) -> str:
    lower = text.lower()
    mapping = [
        (["chocolate", "truffle", "cocoa", "ಚಾಕೊಲೇಟ್", "चॉकलेट"], "homemade chocolates"),
        (["sweet", "mithai", "laddoo", "kaju", "ಸಿಹಿ", "मिठाई", "लड्डू"], "homemade sweets"),
        (["pickle", "achaar", "snack", "chakli", "ಉಪ್ಪಿನಕಾಯಿ", "अचार"], "pickles and snacks"),
        (["soap", "bath", "ಸಾಬೂನು", "साबुन"], "handmade soaps"),
        (["skin", "serum", "oil", "cream", "mask", "ಸ್ಕಿನ್", "स्किन"], "natural skincare products"),
        (["bag", "tote", "potli", "handbag", "ಬ್ಯಾಗ್", "बैग"], "handmade bags"),
        (["jewel", "necklace", "earring", "jhumka", "ಆಭರಣ", "ज्वेलरी"], "handmade jewellery"),
        (["craft", "decor", "terracotta", "brass", "ಅಲಂಕಾರ", "सजावट"], "handmade crafts and home decor"),
    ]
    for keys, label in mapping:
        if any(k in lower for k in keys):
            return label
    return "handmade products"


def _build_rule_based_mentor_reply(question: str, lang: str) -> tuple[str, str]:
    lower = question.lower()
    focus = _extract_product_focus(question)

    # Detect intent
    if any(w in lower for w in ["price", "cost", "margin", "profit", "calculate", "ಬೆಲೆ", "ವೆಚ್ಚ", "ಲಾಭ", "कीमत", "लागत", "मुनाफा"]):
        topic = "pricing_and_costing"
        if lang == "kn":
            reply = (
                f"ನಿಮ್ಮ {focus} ಬೆಲೆಯನ್ನು ಸುಲಭವಾಗಿ ಹೀಗೆ ಲೆಕ್ಕಹಾಕಿ:\n\n"
                "1. ಕಚ್ಚಾ ವಸ್ತುಗಳ ವೆಚ್ಚ: ಪ್ರತಿ ವಸ್ತುವಿಗೆ ಬಳಸಿದ ಸಾಮಗ್ರಿಗಳ ವೆಚ್ಚವನ್ನು ಸೇರಿಸಿ.\n"
                "2. ಪ್ಯಾಕೇಜಿಂಗ್ ವೆಚ್ಚ: ಬಾಕ್ಸ್, ಜಾರ್, ಲೇಬಲ್ ಮತ್ತು ಟೇಪ್ ವೆಚ್ಚವನ್ನು ಸೇರಿಸಿ.\n"
                "3. ನಿಮ್ಮ ಶ್ರಮದ ಮೌಲ್ಯ: ನಿಮ್ಮ ಸಮಯ ಮತ್ತು ಕೌಶಲ್ಯಕ್ಕೆ ನ್ಯಾಯಯುತ ಮೊತ್ತವನ್ನು ಸೇರಿಸಿ.\n"
                "4. ಲಾಭಾಂಶ: ಒಟ್ಟು ವೆಚ್ಚದ ಮೇಲೆ 25%–40% ಲಾಭ ಸೇರಿಸಿ ಮಾರಾಟ ಬೆಲೆ ನಿರ್ಧರಿಸಿ.\n\n"
                "ಹೆಚ್ಚು ನಿಖರವಾಗಿ ಲೆಕ್ಕಹಾಕಲು SheTrade ನ 'Smart Pricing Assistant' ಬಳಸಿ."
            )
        elif lang == "hi":
            reply = (
                f"अपने {focus} की कीमत तय करने का आसान तरीका:\n\n"
                "1. कच्चे माल की लागत: एक पीस बनाने में लगी सामग्री का खर्च जोड़ें।\n"
                "2. पैकेजिंग खर्च: बॉक्स, जार, स्टिकर और टेप की कीमत जोड़ें।\n"
                "3. आपकी मेहनत: अपने समय और कारीगरी का उचित मेहनताना जोड़ें।\n"
                "4. मुनाफा: कुल लागत पर 25%–40% मुनाफा जोड़कर बिक्री मूल्य तय करें।\n\n"
                "सटीक गणना के लिए SheTrade का 'Smart Pricing Assistant' खोलें।"
            )
        else:
            reply = (
                f"Here is a simple step-by-step way to calculate the selling price for your {focus}:\n\n"
                "1. Material Cost: Add up the ingredients or raw materials used for one batch and divide by the number of pieces.\n"
                "2. Packaging Cost: Include boxes, jars, ribbon, labels, and tape per piece.\n"
                "3. Labour Cost: Value your own making time honestly—your skill deserves fair pay.\n"
                "4. Desired Profit: Add a 25%–40% profit margin on top of your total cost.\n\n"
                "Tip: Try our Smart Pricing Assistant tab to enter your exact numbers and compare with marketplace prices."
            )
        return reply, topic

    if any(w in lower for w in ["photo", "image", "picture", "camera", "background", "ಫೋಟೋ", "फोटो"]):
        topic = "product_photography"
        if lang == "kn":
            reply = (
                "ಆಕರ್ಷಕ ಉತ್ಪನ್ನದ ಫೋಟೋಗಳನ್ನು ತೆಗೆಯಲು 4 ಸರಳ ಹಂತಗಳು:\n"
                "1. ಹಗಲು ಬೆಳಕಿನ ಕಿಟಕಿ ಪಕ್ಕದಲ್ಲಿ ಫೋಟೋ ತೆಗೆಯಿರಿ (ಫೋನ್ ಫ್ಲ್ಯಾಶ್ ಆಫ್ ಮಾಡಿ).\n"
                "2. ಸ್ವಚ್ಛವಾದ ಬಟ್ಟೆ ಅಥವಾ ಮರದ ಹಲಗೆಯ ಮೇಲೆ ವಸ್ತುವನ್ನು ಇಡಿ.\n"
                "3. 4–5 ಕೋನಗಳಲ್ಲಿ ತೆಗೆಯಿರಿ: ಮುಂಭಾಗ, ಬದಿ, ಕ್ಲೋಸ್-ಅಪ್ ಮತ್ತು ಪ್ಯಾಕಿಂಗ್.\n"
                "4. ನಮ್ಮ 'AI Product Photo Studio' ಬಳಸಿ ಹಿನ್ನೆಲೆಯನ್ನು ಸ್ವಚ್ಛಗೊಳಿಸಿ."
            )
        elif lang == "hi":
            reply = (
                "अच्छी प्रोडक्ट फोटो लेने के 4 आसान नियम:\n"
                "1. सुबह या दोपहर में खिड़की के पास प्राकृतिक रोशनी में फोटो लें (फ्लैश बंद रखें)।\n"
                "2. साफ कपड़े या लकड़ी की सतह पर उत्पाद रखें।\n"
                "3. 4–5 एंगल लें: सामने से, साइड से, क्लोज़-अप और पैकेजिंग।\n"
                "4. बैकग्राउंड साफ करने के लिए SheTrade का 'AI Product Photo Studio' इस्तेमाल करें।"
            )
        else:
            reply = (
                "You can take clean, trustworthy product photos right at home:\n\n"
                "1. Shoot beside a bright window in natural daylight (turn off harsh flash).\n"
                "2. Use an uncluttered table, linen cloth, or wooden tray.\n"
                "3. Capture 4–5 views: front hero, side angle, close-up detail, and gift packaging.\n"
                "4. Open SheTrade's AI Product Photo Studio to brighten lighting and place your item on a clean studio backdrop."
            )
        return reply, topic

    is_startup_question = any(
        w in lower
        for w in ["how to start", "start selling", "start a ", "don't know", "beginner", "ಪ್ರಾರಂಭ", "शुरू", "शुरुआत"]
    )

    if not is_startup_question and any(
        w in lower for w in ["customer", "market", "promote", "attract", "ಗ್ರಾಹಕ", "ಮಾರಾಟ", "ग्राहक", "मार्केट"]
    ):
        topic = "marketing_and_customers"
        if lang == "kn":
            reply = (
                f"ನಿಮ್ಮ {focus} ಗೆ ಹೆಚ್ಚು ಗ್ರಾಹಕರನ್ನು ಆಕರ್ಷಿಸಲು ಸರಳ ಮಾರ್ಗಗಳು:\n"
                "1. ಸ್ಪಷ್ಟ ಹೆಸರು ಮತ್ತು ಶುದ್ಧ ಪದಾರ್ಥಗಳ ವಿವರಣೆ ಬರೆಯಿರಿ.\n"
                "2. 2–3 ವಸ್ತುಗಳ ಗಿಫ್ಟ್ ಕಾಂಬೊ ಪ್ಯಾಕ್ ರಚಿಸಿ.\n"
                "3. ನಿಮ್ಮ SheTrade ಲಿಂಕ್ ಅನ್ನು WhatsApp ಗುಂಪುಗಳಲ್ಲಿ ಹಂಚಿಕೊಳ್ಳಿ.\n"
                "4. ಮೊದಲ ಆರ್ಡರ್‌ಗಳನ್ನು ಸಮಯಕ್ಕೆ ಸರಿಯಾಗಿ ಕಳುಹಿಸಿ ರಿವ್ಯೂ ಪಡೆಯಿರಿ."
            )
        elif lang == "hi":
            reply = (
                f"अपने {focus} के लिए ज़्यादा ग्राहक पाने के आसान तरीके:\n"
                "1. साफ शीर्षक और शुद्ध सामग्री का विवरण लिखें (AI Description Generator मदद करेगा)।\n"
                "2. त्योहार और जन्मदिन के लिए 2–3 चीज़ों का गिफ्ट कॉम्बो बनाएं।\n"
                "3. अपना SheTrade लिंक परिवार, पड़ोस और सोसाइटी ग्रुप में शेयर करें।\n"
                "4. समय पर डिलीवरी देकर ग्राहकों से अच्छे रिव्यू लें।"
            )
        else:
            reply = (
                f"To attract buyers and grow sales for your {focus}:\n\n"
                "1. Clear Listings: Use specific names and honest ingredient/material details (try our AI Description Generator).\n"
                "2. Gift Bundles: Pair 2–3 complementary items into a festive hamper to increase order value.\n"
                "3. Warm Network First: Share your SheTrade link with local groups and ask early buyers for honest reviews.\n"
                "4. Track Data: Use the AI Business Growth Assistant to spot best-sellers and low-stock items early."
            )
        return reply, topic

    # Default step-by-step beginner business launch guidance (e.g., "I want to start selling homemade chocolates...")
    topic = "starting_a_business"
    if lang == "kn":
        reply = (
            f"ನೀವು {focus} ವ್ಯವಹಾರವನ್ನು ಹಂತ ಹಂತವಾಗಿ ಹೀಗೆ ಪ್ರಾರಂಭಿಸಬಹುದು:\n\n"
            "1. ಅಗತ್ಯ ಸಾಮಗ್ರಿಗಳು: ಉತ್ತಮ ಗುಣಮಟ್ಟದ ಕಚ್ಚಾ ವಸ್ತುಗಳು ಮತ್ತು ಸ್ವಚ್ಛ ಪಾತ್ರೆಗಳನ್ನು ಸಿದ್ಧಪಡಿಸಿ.\n"
            "2. ವೆಚ್ಚ ಲೆಕ್ಕಾಚಾರ: ಸಾಮಗ್ರಿ + ಪ್ಯಾಕಿಂಗ್ + ನಿಮ್ಮ ಶ್ರಮದ ವೆಚ್ಚವನ್ನು ಬರೆಯಿರಿ.\n"
            "3. ಮಾರಾಟ ಬೆಲೆ: ಒಟ್ಟು ವೆಚ್ಚಕ್ಕೆ 30%–40% ಲಾಭ ಸೇರಿಸಿ ಬೆಲೆ ನಿರ್ಧರಿಸಿ.\n"
            "4. ಪ್ಯಾಕೇಜಿಂಗ್: ಆಕರ್ಷಕ ಮತ್ತು ಸುರಕ್ಷಿತ ಕ್ರಾಫ್ಟ್ ಬಾಕ್ಸ್ ಅಥವಾ ಜಾರ್ ಬಳಸಿ.\n"
            "5. ಫೋಟೋಗಳು: ಕಿಟಕಿ ಬೆಳಕಿನಲ್ಲಿ 4 ಕೋನಗಳಲ್ಲಿ ಫೋಟೋ ತೆಗೆಯಿರಿ.\n"
            "6. SheTrade ಪಟ್ಟಿ: ನಿಮ್ಮ ಸೆಲ್ಲರ್ ಸ್ಟುಡಿಯೋದಲ್ಲಿ ಉತ್ಪನ್ನ ಸೇರಿಸಿ.\n"
            "7. ಗ್ರಾಹಕರನ್ನು ಆಕರ್ಷಿಸಿ: ಸಣ್ಣ ಸ್ಯಾಂಪಲ್ ಬ್ಯಾಚ್‌ನಿಂದ ಪ್ರಾರಂಭಿಸಿ ಅಭಿಪ್ರಾಯ ಪಡೆಯಿರಿ."
        )
    elif lang == "hi":
        reply = (
            f"आप {focus} का व्यवसाय इन 7 आसान चरणों में शुरू कर सकती हैं:\n\n"
            "1. ज़रूरी सामग्री: अच्छी गुणवत्ता का कच्चा माल और साफ बर्तन/औज़ार इकट्ठा करें।\n"
            "2. लागत निकालें: सामग्री + पैकेजिंग + अपनी मेहनत का खर्च जोड़ें।\n"
            "3. बिक्री मूल्य तय करें: कुल लागत में 30%–40% मुनाफा जोड़कर सही कीमत रखें।\n"
            "4. पैकेजिंग: साफ, सुरक्षित और आकर्षक क्राफ्ट बॉक्स या जार चुनें।\n"
            "5. प्रोडक्ट फोटो: खिड़की की रोशनी में 4–5 एंगल से फोटो लें या AI Photo Studio से सुधारें।\n"
            "6. SheTrade पर लिस्ट करें: अपने Seller Studio में उत्पाद जोड़ें।\n"
            "7. पहले ग्राहक पाएं: 5–10 पीस के छोटे बैच से शुरू करें और परिचितों से रिव्यू लें।"
        )
    else:
        reply = (
            f"Welcome! Let's build your {focus} business step by step:\n\n"
            "1. Materials Needed: Gather fresh, reliable ingredients or craft materials for a small 5–10 unit starter batch.\n"
            "2. Calculate Cost: Add raw materials + packaging + your making time + small gas/electricity overhead.\n"
            "3. Decide Selling Price: Add a fair 30%–40% profit margin above your total cost (check our Smart Pricing tool).\n"
            "4. Create Packaging: Use clean kraft boxes, airtight jars, or fabric pouches with a simple brand label.\n"
            "5. Product Photographs: Shoot near a sunny window from 4 angles, or polish them in AI Product Photo Studio.\n"
            "6. List on SheTrade: Add a clear title, honest description, stock count, and all 4–5 angles.\n"
            "7. Attract Customers: Share your listing link with friends and local groups, gather reviews, and create gift combos."
        )
    return reply, topic


async def generate_mentor_response(question: str, selected_lang: str = "en", history: list = None):
    lang = detect_language(question, selected_lang)
    rule_reply, topic = _build_rule_based_mentor_reply(question, lang)
    engine_mode = "rule_based_mentor"

    # Optional external LLM integration when OPENAI_API_KEY is configured
    openai_key = os.getenv("OPENAI_API_KEY", "").strip()
    if openai_key:
        lang_name = {"en": "simple beginner-friendly English", "kn": "clear natural Kannada", "hi": "clear natural Hindi"}[lang]
        sys_prompt = (
            f"You are SheTrade AI Business Mentor, a warm, patient business teacher helping beginner women entrepreneurs in India. "
            f"Respond ONLY in {lang_name}. Use short numbered steps, simple words, and realistic Indian rupee (₹) examples. "
            "Never invent fake analytics or promise guaranteed profits."
        )
        msgs = [{"role": "system", "content": sys_prompt}]
        for h in (history or [])[-4:]:
            msgs.append({"role": h.get("role", "user"), "content": h.get("message", "")})
        msgs.append({"role": "user", "content": question})

        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                r = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {openai_key}"},
                    json={"model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"), "messages": msgs, "temperature": 0.5},
                )
                if r.status_code == 200:
                    data = r.json()
                    content = data["choices"][0]["message"]["content"].strip()
                    if content:
                        return {
                            "reply": content,
                            "language": lang,
                            "topic": topic,
                            "engine_mode": "openai_llm",
                            "external_ai_connected": True,
                        }
        except Exception:
            pass

    return {
        "reply": rule_reply,
        "language": lang,
        "topic": topic,
        "engine_mode": engine_mode,
        "external_ai_connected": bool(openai_key),
    }
