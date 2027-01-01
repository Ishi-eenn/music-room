import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Button, StyleSheet, Text, TextInput, View } from 'react-native';
import { checkServer } from './src/server';

export default function App() {
  const [address, setAddress] = useState('http://localhost:3000');
  const [message, setMessage] = useState('未接続');
  const [busy, setBusy] = useState(false);

  const connect = async () => {
    setBusy(true);
    setMessage('接続中...');
    try {
      await checkServer(address);
      setMessage('接続できました');
    } catch (e) {
      setMessage(`接続できません: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Music Room</Text>
      <TextInput
        accessibilityLabel="サーバーのアドレス"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        onChangeText={setAddress}
        style={styles.input}
        value={address}
      />
      <Button title="接続を確認" onPress={connect} disabled={busy} />
      <Text>{message}</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', gap: 16, padding: 24, backgroundColor: '#fff' },
  title: { fontSize: 28, fontWeight: 'bold' },
  input: { borderWidth: 1, borderColor: '#888', borderRadius: 8, padding: 12 },
});
