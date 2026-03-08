import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { DrawerContentComponentProps } from '@react-navigation/drawer';
import { Colors, Spacing, Typography } from '../theme/purple';
import { useAuthStore } from '../stores/authStore';
import { useChatStore } from '../stores/chatStore';

interface NavItem {
  label: string;
  icon: string;
  screen: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: '聊天', icon: '💬', screen: 'Chat' },
  { label: '角色', icon: '🎭', screen: 'Characters' },
  { label: '剧本', icon: '📖', screen: 'Scenarios' },
  { label: '设置', icon: '⚙️', screen: 'Settings' },
];

const Sidebar: React.FC<DrawerContentComponentProps> = (props) => {
  const { navigation, state } = props;
  const user = useAuthStore((s) => s.user);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const conversations = useChatStore((s) => s.conversations);
  const characters = useChatStore((s) => s.characters);
  const setActiveCharacter = useChatStore((s) => s.setActiveCharacter);
  const setActiveConversation = useChatStore((s) => s.setActiveConversation);

  const activeRoute = state.routeNames[state.index];

  const handleLogout = async () => {
    await clearAuth();
  };

  const handleSummonCharacter = (character: (typeof characters)[0]) => {
    setActiveCharacter(character);
    navigation.navigate('Chat', { conversationId: undefined });
    navigation.closeDrawer();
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

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Main Navigation */}
        <View style={styles.section}>
          {NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.screen;
            return (
              <TouchableOpacity
                key={item.screen}
                style={[styles.navItem, isActive && styles.navItemActive]}
                onPress={() => navigation.navigate(item.screen)}
                activeOpacity={0.7}
              >
                <Text style={styles.navIcon}>{item.icon}</Text>
                <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>
                  {item.label}
                </Text>
                {isActive && <View style={styles.activeIndicator} />}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Active Characters with online indicators + quick-summon */}
        {characters.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>角色</Text>
              <TouchableOpacity onPress={() => navigation.navigate('Characters')}>
                <Text style={styles.sectionAction}>全部</Text>
              </TouchableOpacity>
            </View>
            {characters.slice(0, 6).map((char) => {
              const hue = (char.name.charCodeAt(0) ?? 0) % 60;
              const avatarBg = `hsl(${260 + hue}, 65%, 40%)`;
              return (
                <TouchableOpacity
                  key={char.id}
                  style={styles.characterItem}
                  onPress={() => handleSummonCharacter(char)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.charAvatar, { backgroundColor: avatarBg }]}>
                    <Text style={styles.charAvatarText}>{char.name.charAt(0)}</Text>
                  </View>
                  <View style={styles.charInfo}>
                    <Text style={styles.charName} numberOfLines={1}>{char.name}</Text>
                    <Text style={styles.charDesc} numberOfLines={1}>
                      {char.personality || char.description || ''}
                    </Text>
                  </View>
                  <View style={[styles.onlineDot, char.isOnline && styles.onlineDotActive]} />
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Recent Conversations */}
        {conversations.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>最近对话</Text>
            </View>
            {conversations.slice(0, 5).map((conv) => (
              <TouchableOpacity
                key={conv.id}
                style={styles.recentItem}
                onPress={() => {
                  setActiveConversation(conv.id);
                  navigation.navigate('Chat', { conversationId: conv.id });
                  navigation.closeDrawer();
                }}
                activeOpacity={0.7}
              >
                <View style={styles.recentDot} />
                <Text style={styles.recentTitle} numberOfLines={1}>
                  {conv.title}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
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
    marginBottom: Spacing.md,
  },
  logoCircle: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: Typography.fontSizes.lg,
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
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: '#FFFFFF',
  },
  userInfo: { flex: 1 },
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
  },
  scroll: { flex: 1 },
  section: {
    paddingVertical: Spacing.xs,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md + Spacing.sm,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  sectionTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Colors.placeholder,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  sectionAction: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.secondary,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    marginHorizontal: Spacing.sm,
    marginVertical: 1,
    borderRadius: 12,
    gap: Spacing.sm,
    position: 'relative',
  },
  navItemActive: {
    backgroundColor: `${Colors.primary}22`,
    borderWidth: 1,
    borderColor: `${Colors.primary}33`,
  },
  navIcon: { fontSize: 18, width: 24, textAlign: 'center' },
  navLabel: {
    flex: 1,
    fontSize: Typography.fontSizes.md,
    fontWeight: Typography.fontWeights.medium,
    color: Colors.textSecondary,
  },
  navLabelActive: {
    color: Colors.secondary,
    fontWeight: Typography.fontWeights.semibold,
  },
  activeIndicator: {
    width: 3,
    height: 18,
    borderRadius: 2,
    backgroundColor: Colors.primary,
  },
  characterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginHorizontal: Spacing.sm,
    borderRadius: 10,
    gap: Spacing.sm,
  },
  charAvatar: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  charAvatarText: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: '#FFFFFF',
  },
  charInfo: { flex: 1 },
  charName: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.text,
    fontWeight: Typography.fontWeights.medium,
  },
  charDesc: {
    fontSize: Typography.fontSizes.xs,
    color: Colors.placeholder,
    marginTop: 1,
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.border,
  },
  onlineDotActive: {
    backgroundColor: Colors.success,
  },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md + Spacing.sm,
    paddingVertical: Spacing.sm - 2,
    gap: Spacing.sm,
  },
  recentDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: Colors.border,
  },
  recentTitle: {
    fontSize: Typography.fontSizes.sm,
    color: Colors.textSecondary,
    flex: 1,
  },
  footer: {
    paddingBottom: Spacing.lg,
    gap: Spacing.xs,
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
  logoutIcon: { fontSize: 16, width: 24, textAlign: 'center' },
  logoutText: {
    fontSize: Typography.fontSizes.md,
    color: Colors.error,
    fontWeight: Typography.fontWeights.medium,
  },
  version: {
    fontSize: 10,
    color: Colors.placeholder,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
});
