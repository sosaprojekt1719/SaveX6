import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { WebView } from "react-native-webview";

const APP_URL = "https://sosaprojekt1719.github.io/SaveX6/";
const APP_ORIGIN = "https://sosaprojekt1719.github.io";

export default function App() {
  const web = useRef(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const onNavigation = useCallback((request) => {
    if (request.url.startsWith(APP_ORIGIN + "/")) return true;
    if (request.url === APP_ORIGIN) return true;
    if (/^https:\/\//i.test(request.url)) {
      Linking.openURL(request.url).catch(() => {});
      return false;
    }
    return false;
  }, []);

  React.useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (web.current?.canGoBack) {
        web.current.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#080a0e" />
      {failed ? (
        <View style={styles.center}>
          <Text style={styles.brand}>SEVEX6</Text>
          <Text style={styles.title}>Connessione non disponibile</Text>
          <Text style={styles.copy}>Controlla la connessione e riprova ad aprire Advanced Save Studio.</Text>
          <TouchableOpacity style={styles.button} onPress={() => { setFailed(false); setLoading(true); web.current?.reload(); }}>
            <Text style={styles.buttonText}>Riprova</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.fill}>
          <WebView
            ref={web}
            source={{ uri: APP_URL }}
            onShouldStartLoadWithRequest={onNavigation}
            onLoadStart={() => setLoading(true)}
            onLoadEnd={() => setLoading(false)}
            onError={() => { setLoading(false); setFailed(true); }}
            onHttpError={(e) => { if (e.nativeEvent.statusCode >= 500) setFailed(true); }}
            javaScriptEnabled
            domStorageEnabled
            allowsBackForwardNavigationGestures
            allowsInlineMediaPlayback
            sharedCookiesEnabled={false}
            thirdPartyCookiesEnabled={false}
            setSupportMultipleWindows={false}
            originWhitelist={[APP_ORIGIN, APP_ORIGIN + "/*", "https://*"]}
            style={styles.web}
          />
          {loading && (
            <View pointerEvents="none" style={styles.loading}>
              <ActivityIndicator size="large" color="#ff6a2a" />
              <Text style={styles.loadingText}>Avvio SEVEX6…</Text>
            </View>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#080a0e" },
  fill: { flex: 1, backgroundColor: "#080a0e" },
  web: { flex: 1, backgroundColor: "#080a0e" },
  loading: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", backgroundColor: "#080a0e" },
  loadingText: { color: "#aeb5c0", marginTop: 14, fontSize: 13 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 28 },
  brand: { color: "#ff6a2a", fontSize: 14, fontWeight: "800", letterSpacing: 4, marginBottom: 18 },
  title: { color: "#f5f7fa", fontSize: 22, fontWeight: "700", textAlign: "center" },
  copy: { color: "#aeb5c0", fontSize: 14, lineHeight: 21, textAlign: "center", marginTop: 10 },
  button: { backgroundColor: "#ff6a2a", borderRadius: 12, paddingVertical: 13, paddingHorizontal: 24, marginTop: 22 },
  buttonText: { color: "#111318", fontWeight: "800" }
});
