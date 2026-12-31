import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView,
  Alert, ActivityIndicator, RefreshControl, Modal, Platform
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';

const DEFAULT_SERVER = 'http://1rh5wd512152.vicp.fun:8850';

// ==================== API ====================
let _token = '';
let _base = DEFAULT_SERVER;

async function api(path, method = 'GET', body = null) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (_token) opts.headers['X-App-Token'] = _token;
  if (body) opts.body = JSON.stringify(body);
  try {
    const r = await fetch(_base + path, opts);
    return await r.json();
  } catch (e) {
    return { ok: 0, err: '网络错误' };
  }
}

// ==================== LOGIN SCREEN ====================
function LoginScreen({ onLogin }) {
  const [phone, setPhone] = useState('');
  const [pw, setPw] = useState('');
  const [server, setServer] = useState(DEFAULT_SERVER);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const doLogin = async () => {
    if (!phone || !pw) { setErr('请输入手机号和密码'); return; }
    setLoading(true); setErr('');
    _base = server;
    await AsyncStorage.setItem('q07_server', server);
    const d = await api('/v1/app/login', 'POST', { phone, password: pw });
    setLoading(false);
    if (d.ok) {
      _token = d.token;
      await AsyncStorage.setItem('q07_token', d.token);
      onLogin({ phone: d.phone, name: d.name });
    } else {
      setErr(d.err || '登录失败');
    }
  };

  return (
    <View style={s.loginWrap}>
      <Text style={s.logo}>Q7 管理助手</Text>
      <Text style={s.logoSub}>卡密管理 · 订单管理 · 风控告警</Text>
      <TextInput style={s.input} placeholder="手机号" keyboardType="phone-pad"
        maxLength={11} value={phone} onChangeText={setPhone} />
      <TextInput style={s.input} placeholder="密码" secureTextEntry value={pw} onChangeText={setPw} />
      {err ? <Text style={s.err}>{err}</Text> : null}
      <TouchableOpacity style={s.btnPrimary} onPress={doLogin} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>登 录</Text>}
      </TouchableOpacity>
      <TextInput style={[s.input, { fontSize: 13, marginTop: 16, opacity: 0.7 }]}
        placeholder="服务器地址" value={server} onChangeText={setServer} autoCapitalize="none" />
    </View>
  );
}

// ==================== HOME ====================
function HomeScreen({ onLogout }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const d = await api('/v1/app/overview');
    if (d.ok) setData(d);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, []);

  if (loading) return <View style={s.center}><ActivityIndicator size="large" color="#2563eb" /></View>;
  if (!data) return <View style={s.center}><Text style={s.sub}>加载失败，下拉刷新</Text></View>;

  const st = data.stats || {};
  return (
    <ScrollView style={s.content} refreshControl={
      <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
    }>
      <View style={s.statRow}>
        <StatBox num={st.unused || 0} label="可用卡密" color="#16a34a" />
        <StatBox num={st.used || 0} label="已使用" color="#f59e0b" />
        <StatBox num={st.total || 0} label="总卡密" color="#2563eb" />
      </View>
      <View style={s.statRow}>
        <StatBox num={(data.pending || []).length} label="待确认" color="#f59e0b" />
        <StatBox num={st.today || 0} label="今日激活" color="#2563eb" />
        <StatBox num={(data.events || []).filter(e => (e.action||'').includes('risk')).length} label="风控" color="#dc2626" />
      </View>
      <Text style={s.sectionTitle}>待处理订单</Text>
      {(data.pending || []).length === 0 ? (
        <Text style={s.empty}>暂无待确认订单</Text>
      ) : (data.pending || []).map((o, i) => (
        <OrderCard key={i} order={o} showActions onAction={load} />
      ))}
      <Text style={s.sectionTitle}>最新动态</Text>
      {(data.events || []).slice(0, 8).map((e, i) => (
        <View key={i} style={s.eventRow}>
          <Text style={s.eventAction}>{e.action} {e.code || ''}</Text>
          <Text style={s.eventDetail}>{e.detail || ''}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

// ==================== CARDS ====================
function CardsScreen() {
  const [cards, setCards] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [genVisible, setGenVisible] = useState(false);

  const load = useCallback(async () => {
    const d = await api('/v1/app/cards');
    if (d.ok) setCards(d.cards || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, []);

  const filtered = cards.filter(c => {
    if (filter === 'unused') return !c.mid && !c.used && !c.disabled;
    if (filter === 'used') return c.mid || c.used > 0;
    if (filter === 'disabled') return c.disabled;
    return true;
  });

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={s.content}>
        <View style={s.filterRow}>
          {[['all','全部'],['unused','未使用'],['used','已使用'],['disabled','停用']].map(([k, l]) => (
            <TouchableOpacity key={k} style={[s.filterBtn, filter === k && s.filterActive]}
              onPress={() => setFilter(k)}>
              <Text style={[s.filterText, filter === k && s.filterTextActive]}>{l}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {loading ? <ActivityIndicator style={{ marginTop: 30 }} /> :
          filtered.length === 0 ? <Text style={s.empty}>没有卡密</Text> :
          filtered.map((c, i) => <CardCard key={i} card={c} onChanged={load} />)}
      </ScrollView>
      <TouchableOpacity style={s.fab} onPress={() => setGenVisible(true)}>
        <Text style={s.fabText}>+ 发卡</Text>
      </TouchableOpacity>
      <GenModal visible={genVisible} onClose={() => { setGenVisible(false); load(); }} />
    </View>
  );
}

// ==================== COMPONENTS ====================
function StatBox({ num, label, color }) {
  return (
    <View style={s.statBox}>
      <Text style={[s.statNum, { color }]}>{num}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

function CardCard({ card, onChanged }) {
  const toggle = async () => {
    const r = await api('/v1/app/cards/toggle', 'POST', { code: card.code });
    if (r.ok) onChanged();
    else Alert.alert('提示', r.err || '操作失败');
  };
  let badge = <Text style={[s.badge, { backgroundColor: '#dcfce7', color: '#166534' }]}>可用</Text>;
  if (card.disabled) badge = <Text style={[s.badge, { backgroundColor: '#fee2e2', color: '#991b1b' }]}>已停用</Text>;
  else if (card.mid || card.used > 0) badge = <Text style={[s.badge, { backgroundColor: '#dbeafe', color: '#1e40af' }]}>已使用</Text>;

  return (
    <View style={s.cardItem}>
      <View style={{ flex: 1 }}>
        <Text style={s.cardCode} numberOfLines={1}>{card.code}</Text>
        <View style={s.badgeRow}>
          {badge}
          <Text style={s.cardMeta}>{card.quota}次/已用{card.used}</Text>
          {card.note ? <Text style={s.cardMeta}>{card.note}</Text> : null}
        </View>
      </View>
      <TouchableOpacity style={[s.btnSm, { backgroundColor: card.disabled ? '#dcfce7' : '#fee2e2' }]}
        onPress={toggle}>
        <Text style={{ color: card.disabled ? '#166534' : '#991b1b', fontSize: 13 }}>
          {card.disabled ? '启用' : '停用'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

function OrderCard({ order, showActions, onAction }) {
  const issue = async () => {
    const r = await api('/v1/app/orders/issue', 'POST', { no: order.order_no || order.no });
    if (r.ok) onAction();
    else Alert.alert('提示', r.err || '操作失败');
  };
  const cancel = async () => {
    Alert.alert('确认', '确定取消此订单？', [
      { text: '取消' },
      { text: '确定', onPress: async () => {
        const r = await api('/v1/app/orders/cancel', 'POST', { no: order.order_no || order.no });
        if (r.ok) onAction();
      }},
    ]);
  };
  return (
    <View style={s.orderItem}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <Text style={s.orderNo}>{order.order_no || order.no}</Text>
        <Text style={[s.badge, { backgroundColor: order.issued ? '#dcfce7' : '#fef3c7', color: order.issued ? '#166534' : '#92400e' }]}>
          {order.issued ? '已发卡' : '待确认'}
        </Text>
      </View>
      <Text style={s.cardMeta}>金额：¥{order.amount || '?'} · {order.sku || ''}</Text>
      {showActions && (
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <TouchableOpacity style={[s.btnSm, { backgroundColor: '#dcfce7', flex: 1 }]} onPress={issue}>
            <Text style={{ color: '#166534', textAlign: 'center' }}>确认收款发卡</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.btnSm, { backgroundColor: '#fee2e2', flex: 1 }]} onPress={cancel}>
            <Text style={{ color: '#991b1b', textAlign: 'center' }}>取消</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

function GenModal({ visible, onClose }) {
  const [count, setCount] = useState('1');
  const [quota, setQuota] = useState('1');
  const [days, setDays] = useState('0');
  const [note, setNote] = useState('');

  const gen = async () => {
    const r = await api('/v1/app/cards/gen', 'POST', {
      n: parseInt(count) || 1, quota: parseInt(quota) || 1,
      days: parseInt(days) || 0, note
    });
    if (r.ok) Alert.alert('成功', `生成了 ${r.count || count} 张卡`);
    else Alert.alert('失败', r.err || '生成失败');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={s.modalOverlay}>
        <View style={s.modal}>
          <Text style={s.modalTitle}>批量发卡</Text>
          <TextInput style={s.input} placeholder="数量" keyboardType="number-pad" value={count} onChangeText={setCount} />
          <TextInput style={s.input} placeholder="次数（每张卡）" keyboardType="number-pad" value={quota} onChangeText={setQuota} />
          <TextInput style={s.input} placeholder="有效天数（0=永久）" keyboardType="number-pad" value={days} onChangeText={setDays} />
          <TextInput style={s.input} placeholder="备注（可选）" value={note} onChangeText={setNote} />
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
            <TouchableOpacity style={[s.btnOutline, { flex: 1 }]} onPress={onClose}>
              <Text style={{ color: '#2563eb', textAlign: 'center' }}>取消</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.btnPrimary, { flex: 1 }]} onPress={gen}>
              <Text style={s.btnText}>生成</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ==================== ORDERS ====================
function OrdersScreen() {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const d = await api('/v1/app/overview');
    if (d.ok) setOrders([...(d.pending || []), ...(d.recent || [])]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, []);

  const filtered = orders.filter(o => {
    if (filter === 'pending') return !o.issued;
    if (filter === 'done') return o.issued;
    return true;
  });

  return (
    <ScrollView style={s.content}>
      <View style={s.filterRow}>
        {[['all','全部'],['pending','待确认'],['done','已完成']].map(([k, l]) => (
          <TouchableOpacity key={k} style={[s.filterBtn, filter === k && s.filterActive]}
            onPress={() => setFilter(k)}>
            <Text style={[s.filterText, filter === k && s.filterTextActive]}>{l}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {loading ? <ActivityIndicator style={{ marginTop: 30 }} /> :
        filtered.length === 0 ? <Text style={s.empty}>没有订单</Text> :
        filtered.map((o, i) => <OrderCard key={i} order={o} showActions={!o.issued} onAction={load} />)}
    </ScrollView>
  );
}

// ==================== MORE ====================
function MoreScreen({ user, onLogout }) {
  return (
    <ScrollView style={s.content}>
      <View style={s.infoCard}>
        <Text style={s.infoTitle}>{user.name || user.phone}</Text>
        <Text style={s.cardMeta}>{_base}</Text>
      </View>
      <TouchableOpacity style={s.menuItem} onPress={onLogout}>
        <Text style={[s.menuText, { color: '#dc2626' }]}>退出登录</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

// ==================== MAIN APP ====================
export default function App() {
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState('home');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const server = await AsyncStorage.getItem('q07_server');
      const token = await AsyncStorage.getItem('q07_token');
      if (server) _base = server;
      if (token) {
        _token = token;
        const d = await api('/v1/app/me');
        if (d.ok) setUser(d);
      }
      setReady(true);
    })();
  }, []);

  const logout = async () => {
    await api('/v1/app/logout', 'POST');
    _token = '';
    await AsyncStorage.removeItem('q07_token');
    setUser(null);
  };

  if (!ready) return <View style={s.center}><ActivityIndicator size="large" /></View>;
  if (!user) return <><StatusBar style="dark" /><LoginScreen onLogin={setUser} /></>;

  return (
    <>
      <StatusBar style="dark" />
      <View style={s.header}>
        <Text style={s.headerTitle}>
          {tab === 'home' ? '概览' : tab === 'cards' ? '卡密管理' : tab === 'orders' ? '订单管理' : '更多'}
        </Text>
        <TouchableOpacity onPress={logout}><Text style={s.headerBtn}>退出</Text></TouchableOpacity>
      </View>
      {tab === 'home' && <HomeScreen onLogout={logout} />}
      {tab === 'cards' && <CardsScreen />}
      {tab === 'orders' && <OrdersScreen />}
      {tab === 'more' && <MoreScreen user={user} onLogout={logout} />}
      <View style={s.tabBar}>
        {[['home','🏠','概览'],['cards','🎫','卡密'],['orders','📋','订单'],['more','⚙️','更多']].map(([k, icon, label]) => (
          <TouchableOpacity key={k} style={s.tabItem} onPress={() => setTab(k)}>
            <Text style={{ fontSize: 20 }}>{icon}</Text>
            <Text style={[s.tabLabel, tab === k && { color: '#2563eb' }]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </>
  );
}

// ==================== STYLES ====================
const s = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f2f4f8' },
  loginWrap: { flex: 1, justifyContent: 'center', padding: 28, backgroundColor: '#f2f4f8' },
  logo: { fontSize: 32, fontWeight: '700', textAlign: 'center', color: '#1a1d26' },
  logoSub: { fontSize: 14, textAlign: 'center', color: '#6b7280', marginBottom: 36, marginTop: 6 },
  input: {
    backgroundColor: '#fff', borderRadius: 12, padding: 14, fontSize: 16,
    marginBottom: 12, borderWidth: 1.5, borderColor: '#e5e7eb',
  },
  btnPrimary: { backgroundColor: '#2563eb', borderRadius: 12, padding: 15, alignItems: 'center' },
  btnOutline: { backgroundColor: 'transparent', borderRadius: 12, padding: 15, alignItems: 'center', borderWidth: 1.5, borderColor: '#2563eb' },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '600' },
  err: { color: '#dc2626', textAlign: 'center', marginBottom: 10 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 16, paddingTop: Platform.OS === 'ios' ? 56 : 16,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb',
  },
  headerTitle: { fontSize: 18, fontWeight: '600', color: '#1a1d26' },
  headerBtn: { color: '#2563eb', fontSize: 15 },
  content: { flex: 1, padding: 14, paddingBottom: 90 },
  statRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  statBox: {
    flex: 1, backgroundColor: '#fff', borderRadius: 14, padding: 14, alignItems: 'center',
    borderWidth: 1, borderColor: '#e5e7eb',
  },
  statNum: { fontSize: 28, fontWeight: '700' },
  statLabel: { fontSize: 12, color: '#6b7280', marginTop: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '600', marginVertical: 10, color: '#1a1d26' },
  empty: { textAlign: 'center', color: '#6b7280', padding: 30, fontSize: 14 },
  cardItem: {
    backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10,
    borderWidth: 1, borderColor: '#e5e7eb', flexDirection: 'row', alignItems: 'center',
  },
  cardCode: { fontSize: 15, fontWeight: '600', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', color: '#1a1d26' },
  cardMeta: { fontSize: 12, color: '#6b7280', marginTop: 4 },
  badgeRow: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 4 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, fontSize: 11, overflow: 'hidden' },
  btnSm: { padding: 6, borderRadius: 8, minWidth: 60, alignItems: 'center' },
  orderItem: {
    backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10,
    borderWidth: 1, borderColor: '#e5e7eb',
  },
  orderNo: { fontSize: 14, fontWeight: '600', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', color: '#1a1d26' },
  eventRow: { backgroundColor: '#fff', borderRadius: 10, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#e5e7eb' },
  eventAction: { fontSize: 13, fontWeight: '600', color: '#1a1d26' },
  eventDetail: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  filterBtn: {
    paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5,
    borderColor: '#e5e7eb', backgroundColor: '#fff',
  },
  filterActive: { borderColor: '#2563eb', backgroundColor: 'rgba(37,99,235,0.08)' },
  filterText: { fontSize: 13, color: '#6b7280' },
  filterTextActive: { color: '#2563eb' },
  tabBar: {
    flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1,
    borderTopColor: '#e5e7eb', paddingBottom: Platform.OS === 'ios' ? 28 : 8, paddingTop: 8,
  },
  tabItem: { flex: 1, alignItems: 'center' },
  tabLabel: { fontSize: 11, color: '#6b7280', marginTop: 2 },
  fab: {
    position: 'absolute', right: 20, bottom: 90, backgroundColor: '#2563eb',
    borderRadius: 28, paddingVertical: 14, paddingHorizontal: 22,
    elevation: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25, shadowRadius: 5,
  },
  fabText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modal: {
    backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: 24, paddingBottom: Platform.OS === 'ios' ? 44 : 24,
  },
  modalTitle: { fontSize: 18, fontWeight: '600', textAlign: 'center', marginBottom: 18, color: '#1a1d26' },
  infoCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 18, marginBottom: 12,
    borderWidth: 1, borderColor: '#e5e7eb',
  },
  infoTitle: { fontSize: 17, fontWeight: '600', color: '#1a1d26' },
  menuItem: {
    backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 10,
    borderWidth: 1, borderColor: '#e5e7eb',
  },
  menuText: { fontSize: 15, fontWeight: '500' },
  sub: { color: '#6b7280', fontSize: 14 },
});
