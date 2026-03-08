import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Switch,
  ScrollView,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DrawerNavigationProp } from '@react-navigation/drawer';
import { Colors, Spacing, Typography } from '../theme/purple';
import { useAuthStore } from '../stores/authStore';
import type { DrawerParamList } from '../types';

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
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const [notifEnabled, setNotifEnabled] = useState(true);
  const [streamEnabled, setStreamEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);

  const handleLogout = () => {
    Alert.alert('退出登录', '确认退出当前账号？', [
      { text: '取消', style: 'cancel' },
      {
        text: '退出',
        style: 'destructive',
        onPress: () => clearAuth(),
      },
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
        { label: '版本', type: 'info', infoValue: '0.1.0' },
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
        {
          label: '退出登录',
          type: 'action',
          danger: true,
          onPress: handleLogout,
        },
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

        <Text style={styles.footerText}>Yimola · Powered by OpenClaw</Text>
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
  footerText: {
    fontSize: 11,
    color: Colors.placeholder,
    textAlign: 'center',
    marginTop: Spacing.lg,
  },
});
