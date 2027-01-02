export { PlatformProvider, useHeroUIExitGuard, type PlatformProviderProps } from './platform-provider'
export { SegmentedMeter, type SegmentedMeterProps } from './progress'
export * from './stage-progress'
export * from './active-operations-panel'
export { PageTransition, type PageTransitionProps } from './motion'
export { CustomThemeEditor } from './custom-theme-editor'
export * from './search-input'
export * from './toast'
export { SaveBar, SaveBarGroup, type SaveBarProps, type SaveBarReason, type SaveBarConfirm } from './save-bar'
export * from './multi-combobox'
export * from './copy-button'
export * from './api-reference'
export * from './cn'
export * from './clipboard'
export * from './data-table'
export * from './filter-bar'
export * from './command-palette'
export * from './animated-number'
export * from './theme-controls'
export { useHotkeys, type HotkeyBindings, type UseHotkeysOptions } from './use-hotkeys'
export * from './app-shell'
export * from './sidebar-search-trigger'
export * from './account-menu'
export * from './timezone'
export { TimeRangePicker, type TimeRangePickerProps } from './time-range-picker'
export { defaultTimeRangePresets, resolveTimeRange, type TimeRangePreset, type TimeRangeValue } from './time-range'
export * from './secret-reveal-dialog'
export * from './about-dialog'
export { ThemedBrandMark, type BrandGlowConfig, type ThemedBrandMarkProps } from './themed-brand-mark'
export { syncThemedFavicon, useThemedFavicon, useTabBadge, type FaviconBadge, type UseThemedFaviconOptions, type UseTabBadgeOptions } from './themed-favicon'

export { runThemeTransition } from './theme'
export {
  adaptivePollInterval, FAST_OPERATION_POLL, BULK_OPERATION_POLL, DEPLOYMENT_POLL, plural,
  type AdaptivePollOptions, type AdaptivePollStage, type PluralForms,
} from '@sintezza/platform-ui-core'
export { useToastTopOffset } from './use-toast-top-offset'
export * from './app-switcher'
export {
  createAppSwitcherItems, RemoteAppIcon, type CreateAppSwitcherItemsOptions, type RemoteAppIconProps,
  type RuntimeAppConfig,
} from './runtime-apps'
export * from './session-state-page'
export * from './error-boundary'
export * from './chunk-reload'
export * from './personal-api-keys-dialog'
export * from './use-adaptive-poll'
export * from './use-operation-toast'
export * from './relative-time'
export { Countdown, type CountdownProps } from './elapsed-time'
export * from './tag-input'
export { HotkeyRegistryProvider } from './hotkey-registry'
export * from './shortcut-help-dialog'

export * from './use-list-hotkeys'
export * from './onboarding-setup-dialog'
export * from './onboarding-tour'
export { OnboardingProvider, useOnboarding, type OnboardingControls, type OnboardingProviderProps } from './onboarding-provider'
export {
  DEFAULT_SETUP_KEY, isFirstRunSetupDone, markFirstRunSetupDone, onboardingStorageKey,
  readOnboardingState, writeOnboardingState,
  type OnboardingState, type OnboardingStorageScope, type SetupPreferenceOptions,
} from '@sintezza/platform-ui-core'
export * from './notification-bell'
