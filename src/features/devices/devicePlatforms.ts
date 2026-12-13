const LABEL: Record<string, string> = { ANDROID: 'Android', IOS: 'iOS', WEB: 'Web' };

export const platformLabel = (platform: string) => LABEL[platform] ?? platform;

const option = (value: string) => ({ value, label: platformLabel(value) });

/** The platforms a device may have been registered with, to filter the table. */
export const PLATFORM_FILTER_OPTIONS = [{ value: '', label: 'Mọi nền tảng' }, ...Object.keys(LABEL).map(option)];
