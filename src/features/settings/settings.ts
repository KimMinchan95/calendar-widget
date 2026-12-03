import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { z } from 'zod';

import { dataStore } from '@/lib/data-store';

const SETTINGS_PATH = 'settings.json';
const SETTINGS_KEY = ['settings'] as const;

/** Compact 모드의 창 크기(논리 픽셀) */
export const COMPACT_SIZE = { width: 384, height: 520 } as const;

/** Compact 모드에서 아래쪽으로 늘릴 수 있는 최대 높이(논리 픽셀) */
export const MAX_COMPACT_HEIGHT = 1600;

/** tauri.conf.json의 minWidth/minHeight와 맞춘 최소 창 크기 */
export const MIN_WINDOW_SIZE = { width: 300, height: 400 } as const;

const DEFAULT_CUSTOM_SIZE = { width: 480, height: 720 };

const windowSizeSchema = z.object({
  width: z.number().min(MIN_WINDOW_SIZE.width),
  height: z.number().min(MIN_WINDOW_SIZE.height),
});

export const settingsSchema = z.object({
  theme: z.enum(['dark', 'light']).catch('dark'),
  /** 화면 언어 */
  language: z.enum(['ko', 'en']).catch('ko'),
  /** 글씨 크기. large는 달력과 일정 목록의 글씨를 키운다. */
  textSize: z.enum(['normal', 'large']).catch('normal'),
  opacity: z.number().min(0.3).max(1).catch(0.92),
  pinned: z.boolean().catch(true),
  /** compact: 기본 크기, custom: 사용자가 지정해 저장해 둔 크기 */
  sizeMode: z.enum(['compact', 'custom']).catch('compact'),
  customSize: windowSizeSchema.catch(DEFAULT_CUSTOM_SIZE),
  /** Compact 모드에서 사용자가 아래로 늘려 둔 높이. 가로는 항상 COMPACT_SIZE.width */
  compactHeight: z
    .number()
    .min(COMPACT_SIZE.height)
    .max(MAX_COMPACT_HEIGHT)
    .catch(COMPACT_SIZE.height),
  /** 사용자가 직접 조절한 달력 칸 높이(픽셀). null이면 고정 일정 개수에 맞춰 자동으로 정한다. */
  monthCellHeightCompact: z.number().min(36).max(140).nullable().catch(null),
  monthCellHeightComfortable: z
    .number()
    .min(36)
    .max(140)
    .nullable()
    .catch(null),
});

export type Settings = z.infer<typeof settingsSchema>;
export type WindowSize = z.infer<typeof windowSizeSchema>;

export const DEFAULT_SETTINGS: Settings = settingsSchema.parse({});

const useSettingsQuery = () =>
  useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: async () =>
      settingsSchema.parse(
        (await dataStore.read<unknown>(SETTINGS_PATH)) ?? {},
      ),
  });

export const useSettings = () => useSettingsQuery().data ?? DEFAULT_SETTINGS;

/** 디스크에서 설정을 한 번이라도 읽어왔는지 여부. 기본값과 저장된 값을 구분할 때 쓴다. */
export const useSettingsLoaded = () => useSettingsQuery().isSuccess;

export const useUpdateSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<Settings>) => {
      const current = settingsSchema.parse(
        (await dataStore.read<unknown>(SETTINGS_PATH)) ?? {},
      );
      const next = settingsSchema.parse({ ...current, ...patch });
      await dataStore.write(SETTINGS_PATH, next);
      return next;
    },
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: SETTINGS_KEY });
      const previous = queryClient.getQueryData<Settings>(SETTINGS_KEY);
      queryClient.setQueryData<Settings>(SETTINGS_KEY, (old) => ({
        ...(old ?? DEFAULT_SETTINGS),
        ...patch,
      }));
      return { previous };
    },
    onError: (_error, _patch, context) => {
      if (context?.previous)
        queryClient.setQueryData(SETTINGS_KEY, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: SETTINGS_KEY }),
  });
};

export const useApplySettings = (settings: Settings) => {
  useEffect(() => {
    document.documentElement.classList.toggle(
      'dark',
      settings.theme === 'dark',
    );
    document.documentElement.style.setProperty(
      '--widget-opacity',
      String(settings.opacity),
    );
  }, [settings.theme, settings.opacity]);

  useEffect(() => {
    getCurrentWindow()
      .setAlwaysOnBottom(settings.pinned)
      .catch(() => undefined);
  }, [settings.pinned]);
};
