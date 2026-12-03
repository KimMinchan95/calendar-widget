import { useSettings } from '@/features/settings/settings'

import en from './en.json'
import ko from './ko.json'

export type Language = 'ko' | 'en'
export type Texts = typeof ko

/** 언어별 문구(JSON 파일에서 읽는다). 문구를 바꾸거나 언어를 추가할 때는 JSON만 수정하면 된다. */
const LOCALES: Record<Language, Texts> = { ko, en: en as Texts }

export const getTexts = (language: Language): Texts => LOCALES[language]

/** 현재 설정된 화면 언어 */
export const useLanguage = (): Language => useSettings().language

/** 현재 언어의 전체 문구 */
export const useTexts = (): Texts => getTexts(useLanguage())

/** "{title} 삭제" 같은 문구의 자리표시자를 값으로 바꿔 끼운다. */
export const fill = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((acc, [key, value]) => acc.replaceAll(`{${key}}`, String(value)), text)
