type ListingType = 'teacher' | 'school' | 'event' | 'club';

/**
 * 2026-12-22: 掲載の行は誰でも読める。画面に出していなくても、行に入れた値は公開APIから読める。
 * 「運営のみ／公開されません」と書いた欄を、入力の控え（payload.formValues）に入れていたため、
 * メールと電話が外から読めた。控えに入れてよいのは公開してよい値だけにする。
 * DBにも同じ番人（strip_private_listing_form_values）を置いてあるが、ここでも必ず外す。
 */
export const PRIVATE_FORM_KEYS = ['contactEmail', 'contactPhone', 'representative', 'contact', 'onlineUrl'] as const;

export type FormValues = Record<string, string | string[]>;
export const str = (v: string | string[] | undefined): string => (typeof v === 'string' ? v.trim() : '');

/** 先生が活動名を別に書いたとき、氏名は公開名ではない。運営用の表にだけ残す。 */
export function privateRealName(type: ListingType, values: FormValues): string | null {
  if (type !== 'teacher') return null;
  const real = str(values.name);
  const shown = str(values.activityName);
  return real && shown && real !== shown ? real : null;
}

/** 公開の行に入れてよい控え。非公開の欄と、公開名と違う氏名を外す。 */
export function publicFormValues(type: ListingType, values: FormValues): FormValues {
  const out: FormValues = { ...values };
  for (const key of PRIVATE_FORM_KEYS) delete out[key];
  if (privateRealName(type, values)) delete out.name;
  return out;
}

