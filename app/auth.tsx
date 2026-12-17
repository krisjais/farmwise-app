import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useForm, Controller } from "react-hook-form";
import { z } from "zod";
import { COLORS, RADII } from "@/theme/tokens";
import { TRANSLATIONS } from "@/i18n/translations";
import { useAppStore } from "@/stores/useAppStore";
import { farmwiseApi } from "@/services/api";

const AuthSchema = z.object({
  name: z.string().optional(),
  contact: z.string().trim().min(4, "Enter a valid phone number or email."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

type AuthForm = z.infer<typeof AuthSchema>;

export default function AuthScreen() {
  const router = useRouter();
  const { locale, setAuthSession } = useAppStore();
  const t = TRANSLATIONS[locale].auth;
  const [mode, setMode] = useState<"login" | "register">("login");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { control, handleSubmit } = useForm<AuthForm>({
    defaultValues: { name: "", contact: "", password: "" },
  });

  const onSubmit = async (values: AuthForm) => {
    setErrorMsg(null);
    const parsed = AuthSchema.safeParse(values);
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Check your details.");
      return;
    }
    setSubmitting(true);
    try {
      const res =
        mode === "login"
          ? await farmwiseApi.login(values.contact, values.password)
          : await farmwiseApi.register({
              name: values.name?.trim() || "Farmer",
              contact: values.contact,
              password: values.password,
              role: "farmer",
              locale,
            });
      await setAuthSession(res.user, res.user.sessionToken ?? null);
      router.replace("/(tabs)");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await farmwiseApi.demoLogin("u_meera");
      await setAuthSession(res.user, res.user.sessionToken ?? null);
      router.replace("/(tabs)");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Demo login failed. Check backend URL.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={styles.brand}>FarmWise</Text>
            <Text style={styles.heading}>{mode === "login" ? t.signIn : t.signUp}</Text>
          </View>

          <View style={styles.card}>
            {mode === "register" && (
              <Controller
                control={control}
                name="name"
                render={({ field: { onChange, value } }) => (
                  <View style={styles.field}>
                    <Text style={styles.label}>{t.fullName}</Text>
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      placeholder="e.g. Ramesh Pawar"
                      style={styles.input}
                    />
                  </View>
                )}
              />
            )}

            <Controller
              control={control}
              name="contact"
              render={({ field: { onChange, value } }) => (
                <View style={styles.field}>
                  <Text style={styles.label}>{t.phoneOrEmail}</Text>
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="9876543210 or email"
                    style={styles.input}
                  />
                </View>
              )}
            />

            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, value } }) => (
                <View style={styles.field}>
                  <Text style={styles.label}>{t.password}</Text>
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    secureTextEntry
                    placeholder="••••••"
                    style={styles.input}
                  />
                </View>
              )}
            />

            {errorMsg && <Text style={styles.error}>{errorMsg}</Text>}

            <Pressable onPress={() => handleSubmit(onSubmit)()} disabled={submitting} style={styles.primaryBtn}>
              {submitting ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.primaryBtnText}>{mode === "login" ? t.signIn : t.signUp}</Text>
              )}
            </Pressable>

            <Pressable onPress={() => setMode(mode === "login" ? "register" : "login")} style={styles.switchBtn}>
              <Text style={styles.switchText}>
                {mode === "login" ? "New to FarmWise? Create an account" : "Already have an account? Sign in"}
              </Text>
            </Pressable>
          </View>

          <Pressable onPress={handleDemo} disabled={submitting} style={styles.demoBtn}>
            <Text style={styles.demoText}>{t.demoMode}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ivory },
  scroll: { padding: 20, gap: 18, justifyContent: "center", flexGrow: 1 },
  header: { gap: 4 },
  brand: { fontSize: 13, fontWeight: "700", color: COLORS.olive, textTransform: "uppercase" },
  heading: { fontSize: 28, fontWeight: "700", color: COLORS.textPrimary },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xl,
    padding: 20,
    gap: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.textSecondary },
  input: {
    backgroundColor: COLORS.ivory,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  error: { color: COLORS.danger, fontSize: 13, fontWeight: "600" },
  primaryBtn: {
    backgroundColor: COLORS.forest,
    borderRadius: RADII.md,
    paddingVertical: 15,
    alignItems: "center",
  },
  primaryBtnText: { color: COLORS.white, fontSize: 15, fontWeight: "700" },
  switchBtn: { paddingVertical: 6, alignItems: "center" },
  switchText: { color: COLORS.forest, fontSize: 13, fontWeight: "600" },
  demoBtn: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.forest,
    borderRadius: RADII.md,
    paddingVertical: 14,
    alignItems: "center",
  },
  demoText: { color: COLORS.forest, fontSize: 14, fontWeight: "700" },
});
