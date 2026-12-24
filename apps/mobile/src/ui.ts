import { theme } from './theme';

export const fieldStyle = {
  borderWidth: 1,
  borderColor: theme.line,
  padding: 8,
} as const;

export const buttonStyle = {
  backgroundColor: theme.primary,
  padding: 14,
  borderRadius: 999,
} as const;

export const buttonTextStyle = {
  color: theme.cream,
  textAlign: 'center' as const,
};
