import { MD3DarkTheme } from 'react-native-paper';
import type { MD3Theme } from 'react-native-paper';

export const Colors = {
  primary: '#7C3AED',       // violet-600
  secondary: '#A78BFA',     // violet-400
  background: '#0F0B15',    // deep purple-black
  surface: '#1A1425',       // dark purple
  surfaceVariant: '#231830', // slightly lighter surface
  text: '#F5F3FF',          // violet-50
  textSecondary: '#C4B5FD', // violet-300
  accent: '#C4B5FD',        // violet-300
  error: '#EF4444',
  success: '#10B981',
  border: '#2D1F45',
  inputBackground: '#231830',
  userBubble: '#7C3AED',
  botBubble: '#1A1425',
  narratorBubble: '#2D1F45',
  narratorText: '#C4B5FD',
  overlay: 'rgba(15, 11, 21, 0.85)',
  divider: '#2D1F45',
  placeholder: '#6B5A8A',
  drawerBackground: '#120D1E',
  statusBar: '#0F0B15',
} as const;

export const PurpleTheme: MD3Theme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: Colors.primary,
    secondary: Colors.secondary,
    background: Colors.background,
    surface: Colors.surface,
    surfaceVariant: Colors.surfaceVariant,
    onSurface: Colors.text,
    onSurfaceVariant: Colors.textSecondary,
    onBackground: Colors.text,
    onPrimary: '#FFFFFF',
    onSecondary: '#FFFFFF',
    error: Colors.error,
    onError: '#FFFFFF',
    outline: Colors.border,
    inverseSurface: Colors.text,
    inverseOnSurface: Colors.background,
    inversePrimary: Colors.primary,
    elevation: {
      level0: 'transparent',
      level1: Colors.surface,
      level2: Colors.surfaceVariant,
      level3: '#2D1F45',
      level4: '#33234F',
      level5: '#3A2759',
    },
  },
  roundness: 12,
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const Typography = {
  fontSizes: {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 17,
    xl: 20,
    xxl: 24,
    xxxl: 32,
  },
  fontWeights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
} as const;
