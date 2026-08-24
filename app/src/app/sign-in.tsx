import { useSignIn, useSignUp } from "@clerk/expo";
import { useState } from "react";
import { ActivityIndicator, TextInput, View } from "react-native";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { RADIUS, space, TAP_TARGET } from "@/theme/layout";
import { textStyles } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/**
 * Sign in.
 *
 * One screen for both signing in and creating the account, because this app
 * has exactly one user and a separate registration flow would be ceremony for
 * a thing that happens once.
 *
 * Clerk's prebuilt components are not used: they bring their own visual
 * language, and this app's whole point is its own.
 */

type Mode = "credentials" | "verify";

const useStyles = makeStyles((t) => ({
  field: {
    ...textStyles.body,
    color: t.colors.ink,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.line,
    borderRadius: RADIUS.lg,
    paddingHorizontal: space(2),
    minHeight: TAP_TARGET,
    textAlign: "center",
  },
  form: { gap: space(1.5) },
  footer: { alignItems: "center", gap: space(1), paddingTop: space(1) },
}));

export default function SignInScreen() {
  const styles = useStyles();
  const theme = useTheme();
  // The signals API exposes no isLoaded. It does not need one here: index.tsx
  // waits for Clerk before routing to this screen, so by the time it renders
  // the instance is ready.
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();

  const [mode, setMode] = useState<Mode>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy) return;
    setBusy(true);
    setError(null);

    try {
      // Try signing in first. If the account does not exist yet, fall through
      // to creating it, so the user never has to know which mode they are in.
      const { error: signInError } = await signIn.password({ emailAddress: email.trim(), password });

      if (!signInError) {
        if (signIn.status === "complete") await signIn.finalize();
        return;
      }

      const { error: signUpError } = await signUp.password({ emailAddress: email.trim(), password });
      if (signUpError) {
        // Surface the sign in failure, not the sign up one. If the account
        // exists, a wrong password is the real story and "that email is taken"
        // would be actively misleading.
        setError(signInError.message ?? signUpError.message ?? "Could not sign in");
        return;
      }

      if (signUp.status === "complete") {
        await signUp.finalize();
        return;
      }

      if (signUp.unverifiedFields?.includes("email_address")) {
        await signUp.verifications.sendEmailCode();
        setMode("verify");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (busy) return;
    setBusy(true);
    setError(null);

    try {
      const { error: verifyError } = await signUp.verifications.verifyEmailCode({ code: code.trim() });
      if (verifyError) {
        setError(verifyError.message ?? "That code did not work");
        return;
      }
      if (signUp.status === "complete") await signUp.finalize();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen gap={space(3)}>
      <View style={{ gap: space(1), paddingTop: space(8) }}>
        <Text variant="metric">ElysiumHealth</Text>
        <Text variant="bodySmall" color="muted">
          {mode === "credentials" ? "Sign in to continue" : "Check your email for a code"}
        </Text>
      </View>

      {mode === "credentials" ? (
        <View style={styles.form}>
          <TextInput
            style={styles.field}
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            placeholderTextColor={theme.colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          <TextInput
            style={styles.field}
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            placeholderTextColor={theme.colors.muted}
            secureTextEntry
            autoCapitalize="none"
            textContentType="password"
          />
          <Button label={busy ? "Working" : "Continue"} onPress={submit} disabled={busy || !email || !password} />
        </View>
      ) : (
        <View style={styles.form}>
          <TextInput
            style={styles.field}
            value={code}
            onChangeText={setCode}
            placeholder="Six digit code"
            placeholderTextColor={theme.colors.muted}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
          />
          <Button label={busy ? "Working" : "Verify"} onPress={verify} disabled={busy || code.length < 4} />
          <Button label="Back" variant="quiet" onPress={() => setMode("credentials")} disabled={busy} />
        </View>
      )}

      {busy ? <ActivityIndicator color={theme.colors.accent} /> : null}

      {error ? (
        <Text variant="bodySmall" color="ember">
          {error}
        </Text>
      ) : null}

      {/* Clerk mounts its bot check into this node. Sign up fails without it. */}
      <View nativeID="clerk-captcha" />
    </Screen>
  );
}
