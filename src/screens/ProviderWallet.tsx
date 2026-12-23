import { useCallback, useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { api, serializeApiError } from '../api';
import { Button, Card, TextField } from '../components/ui';

export function ProviderWallet() {
  const [wallet, setWallet] = useState<Awaited<ReturnType<typeof api.payoutWallet>>['data'] | null>(null);
  const [banks, setBanks] = useState<{ name: string; code: string }[]>([]);
  const [bankCode, setBankCode] = useState('');
  const [bankSearch, setBankSearch] = useState('');
  const [number, setNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [name, setName] = useState('');
  const [fee, setFee] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const key = useRef('');
  const refresh = useCallback(async () => {
    try { setWallet((await api.payoutWallet()).data); }
    catch (e) { setMessage(serializeApiError(e)); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  const invalidate = () => { setName(''); setFee(null); key.current = ''; };
  const run = async (action: () => Promise<void>) => {
    setBusy(true); setMessage('');
    try { await action(); } catch (e) { setMessage(serializeApiError(e)); }
    finally { setBusy(false); }
  };
  const kobo = () => /^\d+(\.\d{1,2})?$/.test(amount) ? Math.round(Number(amount) * 100) : 0;
  const verify = async () => {
    if (!bankCode || number.length !== 10 || !kobo()) { setMessage('Select a bank, enter a 10-digit account and valid amount.'); return; }
    await run(async () => {
      const resolved = await api.payoutResolve(bankCode, number);
      if (!resolved.data.account_name) throw new Error('Account could not be verified.');
      const quote = await api.payoutQuote(kobo());
      setName(resolved.data.account_name); setFee(quote.data.fee_kobo);
      key.current = Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    });
  };
  const submit = async () => {
    if (!name || fee === null || !key.current) return;
    await run(async () => {
      const result = await api.payoutRequest({ amount_kobo: kobo(), accepted_fee_kobo: fee, bank_code: bankCode, account_number: number, account_name: name, request_key: key.current });
      setMessage('Payout requested for administrator approval. Status: ' + result.data.status);
      setNumber(''); setAmount(''); invalidate(); await refresh();
    });
  };
  return <Card>
    <Text>Provider wallet</Text>
    <Text>Balance ₦{((wallet?.balance_kobo ?? 0) / 100).toFixed(2)}</Text>
    {message ? <Text accessibilityRole="alert">{message}</Text> : null}
    {wallet?.withdrawal_available ? <>
      {!banks.length ? <Button title="Load banks" loading={busy} onPress={() => void run(async () => setBanks((await api.payoutBanks()).data))} /> : <>
        <TextField label="Search banks" value={bankSearch} onChangeText={v => { setBankSearch(v); setBankCode(''); invalidate(); }} />
        {bankSearch.length > 0 && banks.filter(bank => bank.name.toLowerCase().includes(bankSearch.toLowerCase())).slice(0, 8).map(bank =>
          <Button key={bank.code} title={(bankCode === bank.code ? '✓ ' : '') + bank.name} variant="secondary" onPress={() => { setBankCode(bank.code); setBankSearch(bank.name); invalidate(); }} />)}
        {bankCode ? <Text>Selected: {bankSearch}</Text> : null}
      </>}
      <TextField label="Account number" keyboardType="number-pad" value={number} onChangeText={v => { setNumber(v.replace(/\D/g, '').slice(0, 10)); invalidate(); }} />
      <TextField label="Withdrawal amount (₦)" keyboardType="decimal-pad" value={amount} onChangeText={v => { setAmount(v); invalidate(); }} />
      <Button title="Verify account and fee" loading={busy} onPress={() => void verify()} />
      {name && fee !== null ? <>
        <Text>Account: {name}</Text>
        <Text>Transfer fee ₦{(fee / 100).toFixed(2)} · Total wallet debit ₦{((kobo() + fee) / 100).toFixed(2)}</Text>
        <Button title="Confirm payout request and fee" loading={busy} onPress={() => void submit()} />
      </> : null}
    </> : <Text>Live withdrawals are currently unavailable.</Text>}
    {wallet?.withdrawals.map(p => <Text key={p.id}>₦{(p.amount_kobo / 100).toFixed(2)} · {p.status}</Text>)}
  </Card>;
}
