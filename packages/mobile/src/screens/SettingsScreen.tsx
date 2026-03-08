import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Switch,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DrawerNavigationProp } from '@react-navigation/drawer';
import { Colors, Spacing, Typography } from '../theme/purple';
import { useAuthStore } from '../stores/authStore';
import type { DrawerParamList } from '../types';

const BASE_URL = __DEV__ ? 'http://8.137.36.31:3001' : 'https://api.yimola.app';

interface Props {
  navigation: DrawerNavigationProp<DrawerParamList, 'Settings'>;
}

interface SettingRow {
  label: string;
  description?: string;
  type: 'toggle' | 'action' | 'info';
  value?: boolean;
  onToggle?: (v: boolean) => void;
  onPress?: () => void;
  danger?: boolean;
  infoValue?: string;
}

export default function SettingsScreen({ navigation }: Props) {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const [notifEnabled, setNotifEnabled] = useState(true);
  const [streamEnabled, setStreamEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);

  // Host soul
  const [hostSoul, setHostSoul] = useState('');
  const [hostSoulLoading, setHostSoulLoading] = useState(false);
  const [hostSoulSaving, setHostSoulSaving] = useState(false);

  // Proactive chat
  const [proactiveEnabled, setProactiveEnabled] = useState(false);
  const [proactiveFrequency, setProactiveFrequency] = useState('60');
  const [quietStart, setQuietStart] = useState('23:00');
  const [quietEnd, setQuietEnd] = useState('08:00');
  const [proactiveSaving, setProactiveSaving] = useState(false);

  useEffect(() => {
    loadHostSoul();
    loadProactive();
  }, []);

  const loadHostSoul = async () => {
    setHostSoulLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/settings/host-soul`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setHostSoul(data.soul ?? '');
        if (data.proactive !== undefined) {
          setProactiveEnabled(data.proactive.enabled ?? false);
          setProactiveFrequency(String(data.proactive.frequencyMinutes ?? 60));
          setQuietStart(data.proactive.quietHoursStart ?? '23:00');
          setQuietEnd(data.proactive.quietHoursEnd ?? '08:00');
        }
      }
    } catch {}
    finally { setHostSoulLoading(false); }
  };

  const loadProactive = async () => {
    // proactive settings may come from same endpoint; already handled in loadHostSoul
  };

  const saveHostSoul = async () => {
    setHostSoulSaving(true);
    try {
      const res = await fetch(`${BASE_URL}/api/settings/host-soul`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ soul: hostSoul }),
      });
      if (res.ok) {
        Alert.alert('已保存', '主对象性格已更新');
      } else {
        Alert.alert('保存失败', '请稍后重试');
      }
    } catch {
      Alert.alert('保存失败', '网络错误');
    } finally {
      setHostSoulSaving(false);
    }
  };

  const saveProactive = async () => {
    setProactiveSaving(true);
    try {
      const res = await fetch(`${BASE_URL}/api/settings/host-soul`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proactive: {
            enabled: proactiveEnabled,
            frequencyMinutes: parseInt(proactiveFrequency, 10) || 60,
            quietHoursStart: quietStart,
            quietHoursEnd: quietEnd,
          },
        }),
      });
      if (res.ok) {
        Alert.alert('已保存', '主动聊天设置已更新');
      } else {
        Alert.alert('保存失败', '请稍后重试');
      }
    } catch {
      Alert.alert('保存失败', '网络错误');
    } finally {
      setProactiveSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('退出登录', '确认退出当前账号？', [
      { text: '取消', style: 'cancel' },
      { text: '退出', style: 'destructive', onPress: () => clearAuth() },
    ]);
  };

  const sections: { title: string; rows: SettingRow[] }[] = [
    {
      title: '账号',
      rows: [
        { label: '显示名', type: 'info', infoValue: user?.displayName ?? '—' },
        { label: '邮箱', type: 'info', infoValue: user?.email ?? '—' },
        {
          label: '修改密码',
          type: 'action',
          onPress: () => Alert.alert('提示', '密码修改功能即将上线'),
        },
      ],
    },
    {
      title: '聊天',
      rows: [
        {
          label: '流式输出',
          description: '实时显示 AI 打字效果',
          type: 'toggle',
          value: streamEnabled,
          onToggle: setStreamEnabled,
        },
        {
          label: '消息通知',
          description: '接收新消息推送',
          type: 'toggle',
          value: notifEnabled,
          onToggle: setNotifEnabled,
        },
        {
          label: '提示音',
          description: '发送和接收消息时播放声音',
          type: 'toggle',
          value: soundEnabled,
          onToggle: setSoundEnabled,
        },
      ],
    },
    {
      title: '数据',
      rows: [
        {
          label: '清除聊天缓存',
          type: 'action',
          onPress: () =>
            Alert.alert('确认', '清除后需要重新加载聊天记录', [
              { text: '取消', style: 'cancel' },
              { text: '清除', style: 'destructive', onPress: () => {} },
            ]),
        },
        {
          label: '导出聊天记录',
          type: 'action',
          onPress: () => Alert.alert('提示', '导出功能即将上线'),
        },
      ],
    },
    {
      title: '关于',
      rows: [
        { label: '版本', type: 'info', infoValue: '0.3.0' },
        { label: 'AI 引擎', type: 'info', infoValue: 'OpenClaw' },
        {
          label: '开源许可',
          type: 'action',
          onPress: () => Alert.alert('许可', 'MIT License'),
        },
      ],
    },
    {
      title: '危险区域',
      rows: [
        { label: '退出登录', type: 'action', danger: true, onPress: handleLogout },
      ],
    },
  ];

  return (
    <View style={styles.root}>
      <StatusBar style="light" backgroundColor={Colors.background} />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.menuBtn}
          onPress={() => navigation.openDrawer()}
          activeOpacity={0.7}
        >
          <Text style={styles.menuIcon}>☰</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>设置</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.profileAvatar}>
            <Text style={styles.profileAvatarText}>
              {user?.displayName?.charAt(0)?.toUpperCase() ?? 'U'}
            </Text>
          </View>
          <View>
            <Text style={styles.profileName}>{user?.displayName ?? 'Guest'}</Text>
            <Text style={styles.profileEmail}>{user?.email ?? ''}</Text>
          </View>
        </View>

        {/* Host Soul Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>主对象性格设置</Text>
          <View style={styles.sectionCard}>
            <View style={styles.hostSoulContainer}>
              <Text style={styles.rowLabel}>伊莫拉的性格与人设</Text>
              <Text style={styles.rowDesc}>描述伊莫拉的性格、说话风格、价值观等</Text>
              {hostSoulLoading ? (
                <ActivityIndicator color={Colors.primary} style={{ marginTop: Spacing.md }} />
              ) : (
                <TextInput
                  style={styles.soulInput}
                  value={hostSoul}
                  onChangeText={setHostSoul}
                  placeholder="例：温柔体贴、善于倾听，偶尔会撒娇，喜欢用比喻来解释复杂的事情..."
                  placeholderTextColor={Colors.placeholder}
                  multiline
                  numberOfLines={5}
                  textAlignVertical="top"
                  maxLength={1000}
                />
              )}
              <TouchableOpacity
                style={[styles.saveBtn, hostSoulSaving && styles.saveBtnDisabled]}
                onPress={saveHostSoul}
                disabled={hostSoulSaving}
                activeOpacity={0.8}
              >
                {hostSoulSaving
                  ? <ActivityIndicator size="small" color="#FFF" />
                  : <Text style={styles.saveBtnText}>保存性格设置</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Proactive Chat Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>主动聊天设置</Text>
          <View style={styles.sectionCard}>
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <Text style={styles.rowLabel}>主动发起对话</Text>
                <Text style={styles.rowDesc}>伊莫拉会在指定时间主动联系你</Text>
              </View>
              <Switch
                value={proactiveEnabled}
                onValueChange={setProactiveEnabled}
                trackColor={{ false: Colors.border, true: Colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>

            {proactiveEnabled && (
              <>
                <View style={styles.rowDivider} />
                <View style={styles.row}>
                  <View style={styles.rowLeft}>
                    <Text style={styles.rowLabel}>发送频率（分钟）</Text>
                    <Text style={styles.rowDesc}>两次主动消息之间的最短间隔</Text>
                  </View>
                  <TextInput
                    style={styles.freqInput}
                    value={proactiveFrequency}
                    onChangeText={setProactiveFrequency}
                    keyboardType="number-pad"
                    maxLength={4}
                    placeholderTextColor={Colors.placeholder}
                  />
                </View>

                <View style={styles.rowDivider} />
                <View style={styles.row}>
                  <View style={styles.rowLeft}>
                    <Text style={styles.rowLabel}>免打扰时段</Text>
                    <Text style={styles.rowDesc}>该时段内不会主动发送消息</Text>
                  </View>
                </View>
                <View style={styles.quietRow}>
                  <Text style={styles.quietLabel}>开始</Text>
                  <TextInput
                    style={styles.timeInput}
                    value={quietStart}
                    onChangeText={setQuietStart}
                    placeholder="23:00"
                    placeholderTextColor={Colors.placeholder}
                    maxLength={5}
                  />
                  <Text style={styles.quietSep}>—</Text>
                  <Text style={styles.quietLabel}>结束</Text>
                  <TextInput
                    style={styles.timeInput}
                    value={quietEnd}
                    onChangeText={setQuietEnd}
                    placeholder="08:00"
                    placeholderTextColor={Colors.placeholder}
                    maxLength={5}
                  />
                </View>
              </>
            )}

            <View style={styles.rowDivider} />
            <View style={styles.saveRow}>
              <TouchableOpacity
                style={[styles.saveBtn, proactiveSaving && styles.saveBtnDisabled]}
                onPress={saveProactive}
                disabled={proactiveSaving}
                activeOpacity={0.8}
              >
                {proactiveSaving
                  ? <ActivityIndicator size="small" color="#FFF" />
                  : <Text style={styles.saveBtnText}>保存主动聊天设置</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <View style={styles.sectionCard}>
              {section.rows.map((row, idx) => (
                <React.Fragment key={row.label}>
                  {idx > 0 && <View style={styles.rowDivider} />}
                  <View style={styles.row}>
                    <View style={styles.rowLeft}>
                      <Text style={[styles.rowLabel, row.danger && styles.rowLabelDanger]}>
                        {row.label}
                      </Text>
                      {row.description && (
                        <Text style={styles.rowDesc}>{row.description}</Text>
                      )}
                    </View>
                    {row.type === 'toggle' && (
                      <Switch
                        value={row.value}
                        onValueChange={row.onToggle}
                        trackColor={{ false: Colors.border, true: Colors.primary }}
                        thumbColor="#FFFFFF"
                      />
                    )}
                    {row.type === 'info' && (
                      <Text style={styles.rowInfo}>{row.infoValue}</Text>
                    )}
                    {row.type === 'action' && (
                      <TouchableOpacity onPress={row.onPress} activeOpacity={0.7}>
                        <Text style={[styles.rowAction, row.danger && styles.rowLabelDanger]}>
                          {row.danger ? '退出' : '›'}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </React.Fragment>
              ))}
            </View>
          </View>
        ))}

        <Text style={styles.footerText}>伊莫拉星球 · Powered by OpenClaw</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 54 : 44,
    paddingBottom: Spacing.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  menuBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuIcon: { fontSize: 18, color: Colors.text },
  headerTitle: {
    flex: 1,
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: Colors.text,
    marginLeft: Spacing.md,
  },
  scroll: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xxl },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.md,
    marginBottom: Spacing.sm,
  },
  profileAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.secondary,
  },
  profileAvatarText: {
    fontSize: Typography.fontSizes.xxl,
    fontWeight: Typography.fontWeights.bold,
    color: '#FFFFFF',
  },
  profileName: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.text,
  },
  profileEmail: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.placeholder,
    marginTop: 2,
  },
  section: { gap: Spacing.xs },
  sectionTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.placeholder,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginLeft: Spacing.xs,
  },
  sectionCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  hostSoulContainer: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  soulInput: {
    backgroundColor: Colors.inputBackground,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    fontSize: Typography.fontSizes.md,
    color: Colors.text,
    minHeight: 110,
    marginTop: Spacing.sm,
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: Spacing.sm + 2,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: {
    fontSize: Typography.fontSizes.md,
    fontWeight: Typography.fontWeights.semibold,
    color: '#FFFFFF',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    minHeight: 52,
  },
  rowLeft: { flex: 1 },
  rowLabel: {
    fontSize: Typography.fontSizes.md,
    color: Colors.text,
    fontWeight: Typography.fontWeights.medium,
  },
  rowLabelDanger: { color: Colors.error },
  rowDesc: { fontSize: Typography.fontSizes.xs, color: Colors.placeholder, marginTop: 1 },
  rowDivider: { height: 1, backgroundColor: Colors.divider, marginLeft: Spacing.md },
  rowInfo: { fontSize: Typography.fontSizes.sm, color: Colors.placeholder },
  rowAction: { fontSize: 22, color: Colors.border },
  freqInput: {
    backgroundColor: Colors.inputBackground,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs + 2,
    fontSize: Typography.fontSizes.md,
    color: Colors.text,
    width: 64,
    textAlign: 'center',
  },
  quietRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  quietLabel: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.textSecondary,
  },
  quietSep: {
    fontSize: Typography.fontSizes.md,
    color: Colors.placeholder,
  },
  timeInput: {
    backgroundColor: Colors.inputBackground,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs + 2,
    fontSize: Typography.fontSizes.md,
    color: Colors.text,
    width: 70,
    textAlign: 'center',
  },
  saveRow: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  footerText: {
    fontSize: 11,
    color: Colors.placeholder,
    textAlign: 'center',
    marginTop: Spacing.lg,
  },
});
