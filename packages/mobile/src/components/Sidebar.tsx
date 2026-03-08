import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
} from 'react-native';
import { DrawerContentScrollView, DrawerContentComponentProps } from '@react-navigation/drawer';
import { Colors, Spacing, Typography } from '../theme/purple';
import { useAuthStore } from '../stores/authStore';
import { useChatStore } from '../stores/chatStore';

interface NavItem {
  label: string;
  icon: string;
  screen: string;
  description: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: '聊天', icon: '💬', screen: 'Chat', description: 'AI companion chat' },
  { label: '角色', icon: '🎭', screen: 'Characters', description: 'Character gallery' },
  { label: '剧本', icon: '📖', screen: 'Scenarios', description: 'Roleplay scenarios' },
  { label: '设置', icon: '⚙️', screen: 'Settings', description: 'App settings' },
];

const Sidebar: React.FC<DrawerContentComponentProps> = (props) => {
  const { navigation, state } = props;
  const user = useAuthStore((s) => s.user);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const conversations = useChatStore((s) => s.conversations);

  const activeRoute = state.routeNames[state.index];

  const handleNavPress = (screen: string) => {
    navigation.navigate(screen);
  };

  const handleLogout = async () => {
    await clearAuth();
  };

  return (
    <View style={styles.container}>
      {/* Header / User Profile */}
      <View style={styles.header}>
        <View style={styles.logoRow}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoText}>Y</Text>
          </View>
          <Text style={styles.appName}>Yimola</Text>
        </View>
        <View style={styles.userCard}>
          <View style={styles.userAvatar}>
            <Text style={styles.userAvatarText}>
              {user?.displayName?.charAt(0)?.toUpperCase() ?? 'U'}
            </Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName} numberOfLines={1}>
              {user?.displayName ?? 'Guest'}
            </Text>
            <Text style={styles.userEmail} numberOfLines={1}>
              {user?.email ?? ''}
            </Text>
          </View>
          <View style={styles.onlineIndicator} />
        </View>
      </View>

      <View style={styles.divider} />

      {/* Navigation Items */}
      <ScrollView style={styles.nav} showsVerticalScrollIndicator={false}>
        {NAV_ITEMS.map((item) => {
          const isActive = activeRoute === item.screen;
          return (
            <TouchableOpacity
              key={item.screen}
              style={[styles.navItem, isActive && styles.navItemActive]}
              onPress={() => handleNavPress(item.screen)}
              activeOpacity={0.7}
            >
              <Text style={styles.navIcon}>{item.icon}</Text>
              <View style={styles.navTextContainer}>
                <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>
                  {item.label}
                </Text>
                <Text style={styles.navDescription}>{item.description}</Text>
              </View>
              {isActive && <View style={styles.activeIndicator} />}
            </TouchableOpacity>
          );
        })}

        {/* Recent Conversations */}
        {conversations.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>最近对话</Text>
            </View>
            {conversations.slice(0, 5).map((conv) => (
              <TouchableOpacity
                key={conv.id}
                style={styles.recentItem}
                onPress={() => {
                  useChatStore.getState().setActiveConversation(conv.id);
                  navigation.navigate('Chat', { conversationId: conv.id });
                }}
                activeOpacity={0.7}
              >
                <View style={styles.recentDot} />
                <Text style={styles.recentTitle} numberOfLines={1}>
                  {conv.title}
                </Text>
              </TouchableOpacity>
            ))}
          </>
        )}
      </ScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        <View style={styles.divider} />
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.7}
        >
          <Text style={styles.logoutIcon}>🚪</Text>
          <Text style={styles.logoutText}>退出登录</Text>
        </TouchableOpacity>
        <Text style={styles.version}>v0.1.0 · Powered by OpenClaw</Text>
      </View>
    </View>
  );
};

export default Sidebar;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.drawerBackground,
  },
  header: {
    paddingTop: 56,
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  logoCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: '#FFFFFF',
  },
  appName: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: Colors.text,
    letterSpacing: 1,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  userAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: '#FFFFFF',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: Typography.fontSizes.md,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.text,
  },
  userEmail: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.placeholder,
    marginTop: 1,
  },
  onlineIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.success,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginHorizontal: Spacing.md,
  },
  nav: {
    flex: 1,
    paddingTop: Spacing.sm,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    marginHorizontal: Spacing.sm,
    marginVertical: 2,
    borderRadius: 12,
    gap: Spacing.sm,
    position: 'relative',
  },
  navItemActive: {
    backgroundColor: `${Colors.primary}22`,
    borderWidth: 1,
    borderColor: `${Colors.primary}44`,
  },
  navIcon: {
    fontSize: 20,
    width: 28,
    textAlign: 'center',
  },
  navTextContainer: {
    flex: 1,
  },
  navLabel: {
    fontSize: Typography.fontSizes.md,
    fontWeight: Typography.fontWeights.medium,
    color: Colors.textSecondary,
  },
  navLabelActive: {
    color: Colors.secondary,
    fontWeight: Typography.fontWeights.semibold,
  },
  navDescription: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.placeholder,
    marginTop: 1,
  },
  activeIndicator: {
    width: 3,
    height: 20,
    borderRadius: 2,
    backgroundColor: Colors.primary,
  },
  sectionHeader: {
    paddingHorizontal: Spacing.md + Spacing.sm,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xs,
  },
  sectionTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.placeholder,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md + Spacing.sm,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  recentDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.border,
  },
  recentTitle: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.textSecondary,
    flex: 1,
  },
  footer: {
    paddingBottom: Spacing.lg,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginHorizontal: Spacing.sm,
    marginTop: Spacing.sm,
    gap: Spacing.sm,
    borderRadius: 12,
  },
  logoutIcon: {
    fontSize: 18,
    width: 28,
    textAlign: 'center',
  },
  logoutText: {
    fontSize: Typography.fontSizes.md,
    color: Colors.error,
    fontWeight: Typography.fontWeights.medium,
  },
  version: {
    fontSize: 10,
    color: Colors.placeholder,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
});
