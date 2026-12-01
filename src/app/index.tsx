import {
  Alert,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.logoBox}>
        <Text style={styles.logo}>SheTrade</Text>
        <Text style={styles.tagline}>EMPOWER • CONNECT • GROW</Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.emoji}>🌸</Text>

        <Text style={styles.heading}>
          Empowering Women,
          {"\n"}One Business at a Time.
        </Text>

        <Text style={styles.description}>
          Discover amazing products from women entrepreneurs. Support their
          dreams and help businesses grow.
        </Text>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => Alert.alert("Welcome to SheTrade!")}
        >
          <Text style={styles.primaryText}>Get Started →</Text>
        </TouchableOpacity>

        <Text style={styles.footer}>Shop • Support • Empower</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FAF6FF",
    paddingHorizontal: 25,
    paddingTop: 65,
  },
  logoBox: {
    alignItems: "center",
  },
  logo: {
    fontSize: 34,
    fontWeight: "bold",
    color: "#7652C8",
  },
  tagline: {
    fontSize: 10,
    letterSpacing: 3,
    color: "#9B83C9",
    marginTop: 8,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emoji: {
    fontSize: 65,
    marginBottom: 25,
  },
  heading: {
    fontSize: 30,
    fontWeight: "bold",
    color: "#29213B",
    textAlign: "center",
    lineHeight: 40,
  },
  description: {
    fontSize: 15,
    color: "#777080",
    textAlign: "center",
    lineHeight: 25,
    marginTop: 18,
  },
  primaryButton: {
    backgroundColor: "#7652C8",
    width: "100%",
    padding: 18,
    borderRadius: 15,
    alignItems: "center",
    marginTop: 35,
  },
  primaryText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "bold",
  },
  footer: {
    color: "#9B83C9",
    fontSize: 13,
    marginTop: 45,
  },
});
