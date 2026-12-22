import { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { api, serializeApiError } from '../api';
import {
  Button,
  colors,
  Heading,
  InlineNotice,
  Label,
  Screen,
  TextField,
} from '../components/ui';
import { useApp } from '../context';
import type { RootStackParamList } from '../types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

export function WelcomeScreen() {
  const navigation = useNavigation<Navigation>();
  const { completeOnboarding } = useApp();
  const [page, setPage] = useState(0);
  const pages = [
    {
      eyebrow: 'GOOD HELP, CLOSER',
      title: 'Find the right help, right around the corner.',
      body: 'Discover trusted local professionals for the things you need done.',
      mark: '\u2316',
    },
    {
      eyebrow: 'MADE FOR YOUR NEIGHBOURHOOD',
      title: 'Know who\u2019s coming to your door.',
      body: 'Compare services, verified profiles and honest reviews before you book.',
      mark: '\u2713',
    },
    {
      eyebrow: 'SIMPLE FROM START TO FINISH',
      title: 'Book, follow along and get it done.',
      body: 'Send a request and see clear updates while your service is underway.',
      mark: '\u2197',
    },
  ];
  const current = pages[page];

  return (
    <Screen style={styles.welcomeScreen}>
      <View style={styles.welcomeBrand}>
        <Text style={styles.wordmark}>NEYBOR</Text>
        <Label>BENIN CITY, EDO</Label>
      </View>
      <View style={styles.welcomeIllustration}>
        <View style={styles.welcomeCircle}>
          <Text style={styles.welcomeMark}>{current.mark}</Text>
        </View>
        <View style={styles.welcomeOrbitOne} />
        <View style={styles.welcomeOrbitTwo} />
        <View style={styles.welcomePin}><Text style={styles.pinText}>\u2726</Text></View>
      </View>
      <View style={styles.welcomeCopy}>
        <Label>{current.eyebrow}</Label>
        <Text style={styles.welcomeTitle}>{current.title}</Text>
        <Text style={styles.welcomeBody}>{current.body}</Text>
      </View>
      <View style={styles.pageDots}>
        {pages.map((item, index) => (
          <View
            accessibilityLabel={index === page ? 'Current page' : undefined}
            key={item.eyebrow}
            style={[styles.pageDot, index === page && styles.pageDotActive]}
          />
        ))}
      </View>
      <View style={styles.welcomeActions}>
        <Button
          title={page === pages.length - 1 ? 'Get started' : 'Continue'}
          onPress={async () => {
            if (page < pages.length - 1) {
              setPage((value) => value + 1);
            } else {
              await completeOnboarding();
              navigation.navigate('Register');
            }
          }}
        />
        {page === pages.length - 1 ? (
          <Button
            title="I already have an account"
            variant="text"
          onPress={async () => {
                await completeOnboarding();
                navigation.navigate('Login');
              }}
          />
        ) : (
            <Button
              title="Skip"
              variant="text"
                onPress={async () => {
                await completeOnboarding();
                navigation.navigate('Login');
              }}
            />
        )}
        {page === pages.length - 1 ? (
          <Button
            title="Explore as a guest"
            variant="text"
            onPress={async () => {
                await completeOnboarding();
                navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
              }}
            />
        ) : null}
      </View>
    </Screen>
  );
}

export function LoginScreen() {
  const navigation = useNavigation<Navigation>();
  const route = useRoute<RouteProp<RootStackParamList, 'Login'>>();
  const { signIn } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your email and password to continue.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.login(email.trim(), password);
      await signIn(response.data, response.token);
      if (response.data.role === 'service_provider') {
        navigation.reset({ index: 0, routes: [{ name: 'ProviderTabs' }] });
      } else if (route.params?.serviceId) {
        navigation.replace('Request', { serviceId: route.params.serviceId });
      } else {
        navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
      }
    } catch (loginError) {
      setError(serializeApiError(loginError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <BackLink onPress={() => navigation.goBack()} />
      <View style={styles.authBrand}>
        <Text style={styles.wordmark}>NEYBOR</Text>
      </View>
      <Heading
        subtitle="Sign in to pick up where you left off."
      >
        Welcome back
      </Heading>
      {error ? <InlineNotice kind="error" message={error} /> : null}
      <TextField
        label="Email address"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        placeholder="you@example.com"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="password"
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
        placeholder="Your password"
      />
      <Button
        title="Forgot password?"
        variant="text"
        onPress={() => navigation.navigate('ForgotPassword')}
      />
      <Button title="Sign in" onPress={() => void submit()} loading={loading} />
      <View style={styles.authFoot}>
        <Text style={styles.mutedText}>New to Neybor?</Text>
        <Button
          title="Create an account"
          variant="text"
          onPress={() => navigation.navigate('Register')}
        />
      </View>
    </Screen>
  );
}

export function RegisterScreen() {
  const navigation = useNavigation<Navigation>();
  const { signIn } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [accountRole, setAccountRole] = useState<'customer' | 'service_provider'>('customer');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError('');
    if (name.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }
    if (accountRole === 'service_provider' && !phone.trim()) {
      setError('A phone number is required for a professional account.');
      return;
    }
    if (password.length < 8) {
      setError('Choose a password with at least 8 characters.');
      return;
    }
    if (password !== confirmation) {
      setError('Your passwords don\u2019t match.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.register({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        role: accountRole,
        password,
        password_confirmation: confirmation,
      });
      await signIn(response.data, response.token);
      if (accountRole === 'service_provider') {
        navigation.reset({ index: 0, routes: [{ name: 'ProviderTabs' }] });
      } else {
        navigation.replace('VerifyAccount');
      }
    } catch (registerError) {
      setError(serializeApiError(registerError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <BackLink onPress={() => navigation.goBack()} />
      <View style={styles.authBrand}>
        <Text style={styles.wordmark}>NEYBOR</Text>
      </View>
      <Heading subtitle={accountRole === 'service_provider'
        ? 'Create your professional account and start building your local business.'
        : 'Create an account to find and book local services.'}>
        Create your account
      </Heading>
      {error ? <InlineNotice kind="error" message={error} /> : null}
      <View style={styles.accountType}>
        {([
          ['customer', 'I need a service'],
          ['service_provider', 'I provide services'],
        ] as const).map(([role, label]) => (
          <Pressable
            key={role}
            accessibilityRole="button"
            accessibilityState={{ selected: accountRole === role }}
            onPress={() => setAccountRole(role)}
            style={[styles.accountTypeOption, accountRole === role && styles.accountTypeSelected]}
          >
            <Text style={[styles.accountTypeText, accountRole === role && styles.accountTypeTextSelected]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <TextField
        label="Your name"
        value={name}
        onChangeText={setName}
        autoComplete="name"
        textContentType="name"
        placeholder="e.g. Ada Okafor"
      />
      <TextField
        label="Email address"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        placeholder="you@example.com"
      />
      <TextField
        label={accountRole === 'service_provider' ? 'Phone number' : 'Phone number (optional)'}
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        placeholder="+234 800 000 0000"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        placeholder="At least 8 characters"
      />
      <TextField
        label="Confirm password"
        value={confirmation}
        onChangeText={setConfirmation}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        placeholder="Enter your password again"
        onSubmitEditing={() => void submit()}
      />
      <Text style={styles.legal}>
        {accountRole === 'service_provider'
          ? 'Your email must be verified. Provider access to customer requests starts only after identity review and administrator approval.'
          : 'By creating an account, you agree to Neybor\u2019s Terms and Privacy Policy.'}
      </Text>
      <Button
        title="Create account"
        loading={loading}
        onPress={() => void submit()}
      />
      <View style={styles.authFoot}>
        <Text style={styles.mutedText}>Already have an account?</Text>
        <Button
          title="Sign in"
          variant="text"
          onPress={() => navigation.navigate('Login')}
        />
      </View>
    </Screen>
  );
}

export function ForgotPasswordScreen() {
  const navigation = useNavigation<Navigation>();
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setMessage('');
    setError('');
    if (!email.trim()) {
      setError('Enter the email address linked to your account.');
      return;
    }
    setLoading(true);
    try {
      const response = await api.requestPasswordReset(email.trim());
      setMessage(response.message);
    } catch (resetError) {
      setError(serializeApiError(resetError));
    } finally {
      setLoading(false);
    }
  };

  const reset = async () => {
    setMessage('');
    setError('');
    if (!resetToken.trim() || newPassword.length < 8) {
      setError('Enter your reset token and a new password with at least 8 characters.');
      return;
    }
    if (newPassword !== passwordConfirmation) {
      setError('Your passwords don\u2019t match.');
      return;
    }
    setLoading(true);
    try {
      const response = await api.resetPassword({
        email: email.trim(),
        token: resetToken.trim(),
        password: newPassword,
        password_confirmation: passwordConfirmation,
      });
      setMessage(response.message);
      setResetToken('');
      setNewPassword('');
      setPasswordConfirmation('');
    } catch (resetError) {
      setError(serializeApiError(resetError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <BackLink onPress={() => navigation.goBack()} />
      <View style={styles.authMark}><Text style={styles.authMarkGlyph}>\u21bb</Text></View>
      <Heading subtitle="We\u2019ll send a secure reset link to your email address.">
        Reset your password
      </Heading>
      {error ? <InlineNotice kind="error" message={error} /> : null}
      {message ? <InlineNotice kind="success" message={message} /> : null}
      <TextField
        label="Email address"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        placeholder="you@example.com"
      />
      {!message ? (
        <Button
          title="Send reset link"
          onPress={() => void submit()}
          loading={loading}
        />
      ) : (
        <>
          <Text style={styles.legal}>
            Open the link in your email. If it contains a reset token, enter it
            below to finish in the app.
          </Text>
          <TextField
            label="Reset token"
            value={resetToken}
            onChangeText={setResetToken}
            autoCapitalize="none"
            placeholder="Paste the token from your email"
          />
          <TextField
            label="New password"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            placeholder="At least 8 characters"
          />
          <TextField
            label="Confirm new password"
            value={passwordConfirmation}
            onChangeText={setPasswordConfirmation}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            placeholder="Enter your new password again"
          />
          <Button
            title="Reset password"
            onPress={() => void reset()}
            loading={loading}
          />
        </>
      )}
    </Screen>
  );
}

export function VerifyAccountScreen() {
  const navigation = useNavigation<Navigation>();
  const { user, refreshUser } = useApp();
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const resend = async () => {
    if (cooldown > 0 || loading) return;
    setMessage('');
    setError('');
    setLoading(true);
    try {
      const response = await api.sendVerificationEmail();
      setMessage(response.message);
      setCooldown(60);
    } catch (sendError) {
      setError(serializeApiError(sendError));
    } finally {
      setLoading(false);
    }
  };

  const verify = async () => {
    setMessage('');
    setError('');
    if (!/^\d{4}$/.test(code.trim())) {
      setError('Enter the 4-digit verification code from your email.');
      return;
    }
    setLoading(true);
    try {
      const response = await api.verifyEmail(code.trim());
      await refreshUser();
      setMessage(response.message);
      navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
    } catch (verifyError) {
      setError(serializeApiError(verifyError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <View style={styles.authMark}><Text style={styles.authMarkGlyph}>\u2709</Text></View>
      <Heading subtitle={`We sent a 4-digit verification code to ${user?.email ?? 'your email address'}.`}>
        Verify your email
      </Heading>
      {error ? <InlineNotice kind="error" message={error} /> : null}
      {message ? <InlineNotice kind="success" message={message} /> : null}
      <TextField
        label="4-digit verification code"
        value={code}
        onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 4))}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="number-pad"
        maxLength={4}
        placeholder="Enter the 4-digit code"
        onSubmitEditing={() => void verify()}
      />
      <Button title="Verify email" loading={loading} onPress={() => void verify()} />
      <Button
        title={
          cooldown > 0
            ? `Resend code in ${cooldown}s`
            : 'Resend verification code'
        }
        variant="text"
        loading={loading}
        disabled={cooldown > 0}
        onPress={() => void resend()}
      />
      <Button
        title="I\u2019ve verified my email"
        variant="secondary"
        loading={loading}
        onPress={async () => {
          setError('');
          setMessage('');
          try {
            await refreshUser();
            navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
          } catch (verificationError) {
            setError(serializeApiError(verificationError));
          }
        }}
      />
    </Screen>
  );
}

function BackLink({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Go back"
      onPress={onPress}
      style={styles.back}
    >
      <Text style={styles.backText}>\u2039</Text>
      <Text style={styles.backLabel}>Back</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  welcomeScreen: { justifyContent: 'space-between', paddingTop: 16 },
  welcomeBrand: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  wordmark: { color: colors.greenDark, fontSize: 20, fontWeight: '900', letterSpacing: 1.5 },
  welcomeIllustration: { minHeight: 270, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  welcomeCircle: { width: 190, height: 190, borderRadius: 100, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' },
  welcomeMark: { color: colors.green, fontSize: 83, fontWeight: '800' },
  welcomeOrbitOne: { position: 'absolute', width: 248, height: 248, borderRadius: 130, borderWidth: 1, borderColor: '#dce8dd' },
  welcomeOrbitTwo: { position: 'absolute', width: 292, height: 292, borderRadius: 150, borderWidth: 1, borderColor: '#e7eee8' },
  welcomePin: { position: 'absolute', top: 43, right: '22%', width: 42, height: 42, borderRadius: 22, backgroundColor: colors.greenDark, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.white },
  pinText: { color: colors.white, fontSize: 15 },
  welcomeCopy: { gap: 12, alignItems: 'center', paddingHorizontal: 10 },
  welcomeTitle: { color: colors.ink, fontSize: 31, lineHeight: 37, textAlign: 'center', fontWeight: '800' },
  welcomeBody: { color: colors.muted, fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 340 },
  pageDots: { flexDirection: 'row', justifyContent: 'center', gap: 7 },
  pageDot: { width: 7, height: 7, borderRadius: 5, backgroundColor: '#d6ded7' },
  pageDotActive: { width: 23, backgroundColor: colors.green },
  welcomeActions: { gap: 8 },
  authBrand: { alignItems: 'center', paddingVertical: 10 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, paddingVertical: 3 },
  backText: { color: colors.green, fontSize: 29, lineHeight: 30 },
  backLabel: { color: colors.green, fontSize: 14, fontWeight: '700' },
  authFoot: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 3, marginTop: 6 },
  mutedText: { color: colors.muted, fontSize: 13 },
  legal: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  accountType: { flexDirection: 'row', gap: 8 },
  accountTypeOption: { flex: 1, minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  accountTypeSelected: { backgroundColor: colors.mint, borderColor: colors.green },
  accountTypeText: { color: colors.muted, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  accountTypeTextSelected: { color: colors.greenDark },
  authMark: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' },
  authMarkGlyph: { color: colors.green, fontWeight: '800', fontSize: 27 },
});
