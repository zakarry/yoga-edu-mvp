import type { Club, EventItem, School, SearchItem, Teacher } from '../data';
import { clubs, events, schools, teachers } from '../data';
import { supabase } from '../lib/supabase';
import { privateRealName, publicFormValues, str } from '../lib/listingPrivacy';

interface DirectoryRow {
  id: string;
  legacy_id: string;
  name: string;
  area: string;
  latitude: number;
  longitude: number;
  description: string;
  is_published: boolean;
  verified: boolean;
  city: string | null;
  target_levels?: string[];
  specialties?: string[];
  formats?: string[];
  certifications?: string[];
  foreign_support_status?: string;
  languages?: string[];
  language_level?: string;
  pro_yoga_status?: string;
  beginner_friendly?: boolean;
  school_types?: string[];
  programs?: string[];
  strengths?: string[];
  international_support_level?: string;
  pro_yoga_supported?: boolean;
  featured?: boolean;
  priority_rank?: number;
  admin_recommended?: boolean;
  google_place_id?: string | null;
  website_url?: string | null;
  // 2026-12-19: 公開する連絡の入口。連絡先（メール・電話）は別表なので、ここには無い。
  sns_url?: string | null;
  booking_url?: string | null;
  address?: string | null;
  event_date?: string;
  date?: string;
  organizer_type?: string;
  event_types?: string[];
  content_tags?: string[];
  foreign_participant_status?: string;
  has_interpreter?: boolean;
  is_international_event?: boolean;
  club_types?: string[];
  activities?: string[];
  international_exchange_available?: boolean;
  /** 2026-12-23: 第4段階Bで足した列。 */
  accepting_status?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  place?: string | null;
  price?: string | null;
  capacity?: string | null;
  apply_url?: string | null;
  organizer?: string | null;
  speakers?: string | null;
}

const tableByType = {
  teacher: 'teachers',
  school: 'schools',
  event: 'events',
  club: 'clubs',
} as const;

const fieldsByType = {
  teacher: 'id, legacy_id, name, area, latitude, longitude, description, target_levels, specialties, formats, certifications, foreign_support_status, languages, language_level, pro_yoga_status, beginner_friendly, website_url, sns_url, booking_url, is_published, verified, city, accepting_status',
  school: 'id, legacy_id, name, area, latitude, longitude, description, school_types, programs, strengths, foreign_support_status, languages, international_support_level, pro_yoga_supported, featured, priority_rank, admin_recommended, google_place_id, website_url, sns_url, booking_url, address, is_published, verified, city, accepting_status',
  // 2026-12-23: 第4段階Bで列にした。控え（payload）からではなく列から読む。
  event: 'id, legacy_id, name, area, latitude, longitude, event_date, description, organizer_type, event_types, content_tags, foreign_participant_status, languages, has_interpreter, is_international_event, is_published, verified, city, place, start_time, end_time, price, capacity, apply_url, website_url, sns_url',
  club: 'id, legacy_id, name, area, latitude, longitude, description, club_types, activities, foreign_participant_status, languages, international_exchange_available, is_published, verified, city, website_url, sns_url, booking_url, accepting_status',
} as const;

function baseRow(row: DirectoryRow): Pick<SearchItem, 'id' | 'name' | 'area' | 'lat' | 'lng' | 'description' | 'verified' | 'city'> {
  return {
    id: row.legacy_id,
    name: row.name,
    area: row.area,
    lat: row.latitude,
    lng: row.longitude,
    description: row.description,
    verified: row.verified ?? false,
    city: row.city ?? undefined,
  };
}

function adaptTeacher(row: DirectoryRow): Teacher {
  return {
    ...baseRow(row),
    type: 'teacher',
    targetLevels: row.target_levels ?? [],
    specialties: row.specialties ?? [],
    formats: row.formats ?? [],
    certifications: row.certifications ?? [],
    foreignSupportStatus: row.foreign_support_status as Teacher['foreignSupportStatus'],
    languages: row.languages ?? [],
    languageLevel: row.language_level ?? '',
    proYogaStatus: row.pro_yoga_status ?? '',
    websiteUrl: row.website_url ?? undefined,
    snsUrl: row.sns_url ?? undefined,
    bookingUrl: row.booking_url ?? undefined,
    acceptingStatus: (row.accepting_status as '受付中' | '要相談' | '募集していない') ?? undefined,
  };
}

function adaptSchool(row: DirectoryRow): School {
  return {
    ...baseRow(row),
    type: 'school',
    schoolTypes: row.school_types ?? [],
    programs: row.programs ?? [],
    strengths: row.strengths ?? [],
    foreignSupportStatus: row.foreign_support_status as School['foreignSupportStatus'],
    languages: row.languages ?? [],
    internationalSupportLevel: row.international_support_level ?? '',
    proYogaSupported: row.pro_yoga_supported ?? false,
    address: row.address ?? undefined,
    websiteUrl: row.website_url ?? undefined,
    snsUrl: row.sns_url ?? undefined,
    acceptingStatus: (row.accepting_status as '受付中' | '要相談' | '募集していない') ?? undefined,
    bookingUrl: row.booking_url ?? undefined,
    featured: row.featured ?? false,
    priorityRank: row.priority_rank ?? 0,
    adminRecommended: row.admin_recommended ?? false,
  };
}

function adaptEvent(row: DirectoryRow): EventItem {
  return {
    ...baseRow(row),
    type: 'event',
    date: row.event_date ?? row.date ?? '',
    organizerType: row.organizer_type ?? '',
    eventTypes: row.event_types ?? [],
    contentTags: row.content_tags ?? [],
    foreignParticipantStatus: row.foreign_participant_status as EventItem['foreignParticipantStatus'],
    languages: row.languages ?? [],
    hasInterpreter: row.has_interpreter ?? false,
    isInternationalEvent: row.is_international_event ?? false,
    startTime: row.start_time ?? undefined,
    endTime: row.end_time ?? undefined,
    place: row.place ?? undefined,
    price: row.price ?? undefined,
    capacity: row.capacity ?? undefined,
    applyUrl: row.apply_url ?? undefined,
    organizer: row.organizer ?? undefined,
    speakers: row.speakers ?? undefined,
    websiteUrl: row.website_url ?? undefined,
    snsUrl: row.sns_url ?? undefined,
  };
}

function adaptClub(row: DirectoryRow): Club {
  return {
    ...baseRow(row),
    type: 'club',
    clubTypes: row.club_types ?? [],
    activities: row.activities ?? [],
    foreignParticipantStatus: row.foreign_participant_status as Club['foreignParticipantStatus'],
    languages: row.languages ?? [],
    internationalExchangeAvailable: row.international_exchange_available ?? false,
    websiteUrl: row.website_url ?? undefined,
    snsUrl: row.sns_url ?? undefined,
    bookingUrl: row.booking_url ?? undefined,
    acceptingStatus: (row.accepting_status as '受付中' | '要相談' | '募集していない') ?? undefined,
  };
}

async function fetchType<T extends SearchItem>(type: T['type'], fallback: T[], adapter: (row: DirectoryRow) => T): Promise<{ data: T[]; usedFallback: boolean; error: string | null }> {
  if (!supabase) return { data: fallback, usedFallback: true, error: 'Supabase is not configured' };
  const { data, error } = await supabase
    .from(tableByType[type])
    .select(fieldsByType[type])
    .eq('is_published', true)
    .order('legacy_id');
  if (error) return { data: fallback, usedFallback: true, error: error.message };
  if (!data) return { data: fallback, usedFallback: true, error: 'Directory response was empty' };
  return { data: (data as DirectoryRow[]).map(adapter), usedFallback: false, error: null };
}

export async function fetchDirectory(): Promise<{
  teachers: Teacher[];
  schools: School[];
  events: EventItem[];
  clubs: Club[];
  usedFallback: boolean;
  errors: Partial<Record<SearchItem['type'], string>>;
}> {
  const results = await Promise.all([
    fetchType<Teacher>('teacher', teachers, adaptTeacher),
    fetchType<School>('school', schools, adaptSchool),
    fetchType<EventItem>('event', events, adaptEvent),
    fetchType<Club>('club', clubs, adaptClub),
  ]);
  const errors: Partial<Record<SearchItem['type'], string>> = {};
  results.forEach((result, index) => {
    if (result.error) errors[(['teacher', 'school', 'event', 'club'] as const)[index]] = result.error;
  });
  return {
    teachers: results[0].data,
    schools: results[1].data,
    events: results[2].data,
    clubs: results[3].data,
    usedFallback: results.some((result) => result.usedFallback),
    errors,
  };
}

export async function findTeacherRecord(legacyId: string): Promise<{ id: string; error: string | null }> {
  if (!supabase) return { id: legacyId, error: '現在クラウド保存を利用できません' };
  const { data, error } = await supabase.from('teachers').select('id').eq('legacy_id', legacyId).maybeSingle();
  if (error || !data) return { id: '', error: error?.message ?? '先生が見つかりません' };
  return { id: data.id as string, error: null };
}

/** 登録フォームから届いた掲載を保存する。公開は管理者が切り替えるので、ここでは送らない。 */
/** 2026-12-19: 公開しない連絡先。掲載の行とは別の表に入れる（RLSは行単位なので同じ行に置けない）。 */
export interface ListingContactInput {
  contactEmail: string;
  contactPhone: string | null;
  representativeName: string | null;
}

/**
 * 2026-12-20: 入力された値そのものを payload に残す。
 * 掲載の行（列）は表示用に加工されていて（languages に日本語を足す、formats に
 * オンラインを混ぜる、certifications を3つの欄から1つにまとめる）、元の回答に
 * 戻せない。編集画面で「書いたとおり」を開くために、回答をそのまま持っておく。
 */
/** 掲載の行を組み立てる。登録と編集で同じものを使う。 */
function buildListingRow(item: SearchItem, formValues?: Record<string, string | string[]>): Record<string, unknown> {
  const base = {
    legacy_id: item.id,
    name: item.name,
    area: item.area,
    // 2026-12-22: 市区町村。任意。都道府県だけでは場所が伝わらない。
    city: item.city ?? null,
    description: item.description,
    latitude: item.lat,
    longitude: item.lng,
    lat: item.lat,
    lng: item.lng,
    ...(formValues ? { payload: { formValues: publicFormValues(item.type, formValues) } } : {}),
  };
  let row: Record<string, unknown>;
  if (item.type === 'teacher') {
    row = {
      ...base,
      target_levels: item.targetLevels,
      specialties: item.specialties,
      formats: item.formats,
      certifications: item.certifications,
      foreign_support_status: item.foreignSupportStatus,
      languages: item.languages,
      language_level: item.languageLevel,
      pro_yoga_status: item.proYogaStatus,
      website_url: item.websiteUrl ?? null,
      sns_url: item.snsUrl ?? null,
      booking_url: item.bookingUrl ?? null,
      accepting_status: item.acceptingStatus ?? '要相談',
    };
  } else if (item.type === 'school') {
    row = {
      ...base,
      school_types: item.schoolTypes,
      programs: item.programs,
      strengths: item.strengths,
      foreign_support_status: item.foreignSupportStatus,
      languages: item.languages,
      international_support_level: item.internationalSupportLevel,
      pro_yoga_supported: item.proYogaSupported,
      // 2026-12-19: ここまで入力させておきながら、どれも保存していなかった。
      address: item.address ?? null,
      website_url: item.websiteUrl ?? null,
      sns_url: item.snsUrl ?? null,
      booking_url: item.bookingUrl ?? null,
      accepting_status: item.acceptingStatus ?? '要相談',
    };
  } else if (item.type === 'event') {
    row = {
      ...base,
      event_date: item.date,
      organizer_type: item.organizerType,
      event_types: item.eventTypes,
      content_tags: item.contentTags,
      foreign_participant_status: item.foreignParticipantStatus,
      languages: item.languages,
      has_interpreter: item.hasInterpreter,
      is_international_event: item.isInternationalEvent,
      // 2026-12-23: 控えではなく列に入れる。空は null（「未登録」と区別する）。
      place: item.place || null,
      start_time: item.startTime || null,
      end_time: item.endTime || null,
      price: item.price || null,
      capacity: item.capacity ? Number(item.capacity) : null,
      apply_url: item.applyUrl || null,
      website_url: item.websiteUrl || null,
      sns_url: item.snsUrl || null,
    };
  } else {
    row = {
      ...base,
      club_types: item.clubTypes,
      activities: item.activities,
      foreign_participant_status: item.foreignParticipantStatus,
      languages: item.languages,
      international_exchange_available: item.internationalExchangeAvailable,
      website_url: item.websiteUrl ?? null,
      sns_url: item.snsUrl ?? null,
      booking_url: item.bookingUrl ?? null,
      accepting_status: item.acceptingStatus ?? '要相談',
    };
  }
  return row;
}

export async function submitListing(item: SearchItem, profileId: string, contact?: ListingContactInput, formValues?: Record<string, string | string[]>): Promise<{ error: string | null }> {
  if (!supabase) return { error: '現在クラウド保存を利用できません' };
  const row = { ...buildListingRow(item, formValues), profile_id: profileId };
  const { data: inserted, error } = await supabase.from(tableByType[item.type]).insert(row).select('id').single();
  if (error) return { error: error.message };

  if (contact && inserted?.id) {
    const { error: contactError } = await supabase.from('listing_contacts').insert({
      listing_type: item.type,
      listing_id: inserted.id,
      profile_id: profileId,
      contact_email: contact.contactEmail,
      contact_phone: contact.contactPhone,
      representative_name: contact.representativeName ?? (formValues ? privateRealName(item.type, formValues) : null),
    });
    // 掲載そのものは入っている。連絡先だけ失敗したら、そこだけ伝える。
    if (contactError) return { error: `掲載は登録しましたが、連絡先を保存できませんでした：${contactError.message}` };
  }
  return { error: null };
}

/** 2026-12-20: 運営だけが見る連絡先。申請を見ても連絡が取れなかったので足した。 */
export interface ListingContact {
  email: string;
  phone: string | null;
  representativeName: string | null;
}

export interface PendingListing {
  id: string;
  type: SearchItem['type'];
  name: string;
  area: string;
  description: string;
  createdAt: string;
  /** 2026-12-21: 連盟会員の印。公開の可否とは別。 */
  verified: boolean;
  /** 掲載の持ち主。ログイン用メールを引くために使う。無記名の種データでは null。 */
  profileId: string | null;
  /** 2026-12-21: 持ち主のログイン用メール。運営だけが見る。LINE登録では null。 */
  ownerEmail?: string | null;
  /** 公開されない連絡先。登録のときに入っていれば付く。 */
  contact?: ListingContact;
}

/** 掲載につく連絡先をまとめて読む。管理者だけが全件読める。 */
async function fetchContactsFor(items: { id: string }[]): Promise<Map<string, ListingContact>> {
  const map = new Map<string, ListingContact>();
  if (!supabase || items.length === 0) return map;
  const { data } = await supabase
    .from('listing_contacts')
    .select('listing_id, contact_email, contact_phone, representative_name')
    .in('listing_id', items.map((item) => item.id));
  (data ?? []).forEach((row) => {
    map.set(row.listing_id as string, {
      email: row.contact_email as string,
      phone: (row.contact_phone as string | null) ?? null,
      representativeName: (row.representative_name as string | null) ?? null,
    });
  });
  return map;
}

async function fetchListingsByPublished(published: boolean): Promise<{ items: PendingListing[]; error: string | null }> {
  if (!supabase) return { items: [], error: '現在クラウド保存を利用できません' };
  const types = ['teacher', 'school', 'event', 'club'] as const;
  const results = await Promise.all(types.map(async (type) => {
    const { data, error } = await supabase!
      .from(tableByType[type])
      .select('id, name, area, description, created_at, verified, profile_id')
      .eq('is_published', published)
      .order('created_at', { ascending: false });
    return { type, data, error };
  }));
  const failed = results.find((result) => result.error);
  const items = results.flatMap((result) => (result.data ?? []).map((row) => ({
    id: row.id as string,
    type: result.type,
    name: row.name as string,
    area: row.area as string,
    description: row.description as string,
    createdAt: row.created_at as string,
    verified: (row.verified as boolean | null) ?? false,
    profileId: (row.profile_id as string | null) ?? null,
  })));
  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const contacts = await fetchContactsFor(items);
  return { items: items.map((item) => ({ ...item, contact: contacts.get(item.id) })), error: failed?.error?.message ?? null };
}

/** 公開を待っている掲載。管理者だけが読める。 */
export async function fetchPendingListings() {
  return fetchListingsByPublished(false);
}

/** 2026-12-20: 公開中の掲載。取り下げるために一覧で見られるようにした。 */
export async function fetchPublishedListings() {
  return fetchListingsByPublished(true);
}

/** 2026-12-20: 公開を下げる。行は残るので、確認のうえ戻せる。 */
export async function unpublishListing(type: SearchItem['type'], id: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: '現在クラウド保存を利用できません' };
  const { error } = await supabase.from(tableByType[type]).update({ is_published: false }).eq('id', id);
  return { error: error ? error.message : null };
}

/**
 * 2026-12-20: 掲載を消す。連絡先（メール・電話・氏名）はDBのトリガーで一緒に消える。
 * 戻せないので、画面側で確認を一段入れること。
 */
export async function deleteListing(type: SearchItem['type'], id: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: '現在クラウド保存を利用できません' };
  const { error } = await supabase.from(tableByType[type]).delete().eq('id', id);
  return { error: error ? error.message : null };
}

/** 掲載を公開する。許可とトリガーにより、管理者以外が呼んでも公開にはならない。 */
export async function publishListing(type: SearchItem['type'], id: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: '現在クラウド保存を利用できません' };
  const { error } = await supabase.from(tableByType[type]).update({ is_published: true }).eq('id', id);
  return { error: error ? error.message : null };
}

/**
 * 2026-12-21: 掲載の持ち主のログイン用メール。連盟の名簿（STORES・メルマガ応援団）と
 * 突き合わせるために使う。掲載フォームの連絡先メールとは別のことがあるので両方見る。
 * 運営以外が呼ぶとDB側で拒否される。LINE登録の会員は本物のメールが無いので null。
 */
export async function fetchOwnerEmails(
  profileIds: string[],
): Promise<{ emails: Map<string, string | null>; error: string | null }> {
  const emails = new Map<string, string | null>();
  const ids = Array.from(new Set(profileIds.filter(Boolean)));
  if (!supabase) return { emails, error: '現在クラウド保存を利用できません' };
  if (ids.length === 0) return { emails, error: null };
  const { data, error } = await supabase.rpc('listing_owner_emails', { p_profile_ids: ids });
  /*
    2026-12-21: 取得に失敗したときに空の表を返すと、画面が「メールが無い」と
    区別できず、LINE登録だと誤って表示してしまう。失敗は失敗として返す。
  */
  if (error) return { emails, error: error.message };
  if (!Array.isArray(data)) return { emails, error: '読み取れない応答が返りました' };
  for (const row of data as { profile_id: string; email: string | null }[]) {
    emails.set(row.profile_id, row.email);
  }
  return { emails, error: null };
}

/**
 * 2026-12-21: 連盟会員の印を付け外しする。掲載は登録と同時に公開されるので、
 * この印は公開の可否ではなく「連盟の会員か」を表す。許可とトリガーにより、
 * 管理者以外が呼んでも印は変わらない。
 */
export async function setListingVerified(
  type: SearchItem['type'],
  id: string,
  verified: boolean,
): Promise<{ error: string | null }> {
  if (!supabase) return { error: '現在クラウド保存を利用できません' };
  const { error } = await supabase.from(tableByType[type]).update({ verified }).eq('id', id);
  return { error: error ? error.message : null };
}

/** 2026-12-20: 自分が登録した掲載。本人の編集画面で使う。 */
export interface MyListing {
  id: string;
  type: SearchItem['type'];
  name: string;
  isPublished: boolean;
  createdAt: string;
}

export async function fetchMyListings(profileId: string): Promise<{ items: MyListing[]; error: string | null }> {
  if (!supabase) return { items: [], error: '現在クラウド保存を利用できません' };
  const types = ['teacher', 'school', 'event', 'club'] as const;
  const results = await Promise.all(types.map(async (type) => {
    const { data, error } = await supabase!
      .from(tableByType[type])
      .select('id, name, is_published, verified, city, created_at')
      .eq('profile_id', profileId)
      .order('created_at', { ascending: false });
    return { type, data, error };
  }));
  const failed = results.find((result) => result.error);
  const items = results.flatMap((result) => (result.data ?? []).map((row) => ({
    id: row.id as string,
    type: result.type,
    name: row.name as string,
    isPublished: row.is_published as boolean,
    createdAt: row.created_at as string,
  })));
  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { items, error: failed?.error?.message ?? null };
}

/**
 * 2026-12-20: 編集画面に入れる値。登録のときに保存した回答をそのまま返す。
 * 掲載の列からは元の回答に戻せない（加工されている）ので、回答が無い古い行は
 * null を返し、画面側で「この掲載は作り直しが必要」と伝える。
 */
export async function fetchListingFormValues(type: SearchItem['type'], id: string): Promise<{
  values: Record<string, string | string[]> | null;
  name: string | null;
  error: string | null;
}> {
  if (!supabase) return { values: null, name: null, error: '現在クラウド保存を利用できません' };
  const { data, error } = await supabase.from(tableByType[type]).select('name, payload').eq('id', id).maybeSingle();
  if (error) return { values: null, name: null, error: error.message };
  if (!data) return { values: null, name: null, error: '掲載が見つかりませんでした' };
  const payload = (data.payload ?? {}) as { formValues?: Record<string, string | string[]> };
  if (!payload.formValues) return { values: null, name: (data.name as string) ?? null, error: null };
  // 非公開の欄は運営用の表から読む（本人と運営だけが読める）。読めなければ空のまま開く。
  const values: Record<string, string | string[]> = { ...payload.formValues };
  const { data: contact } = await supabase
    .from('listing_contacts')
    .select('contact_email, contact_phone, representative_name')
    .eq('listing_type', type)
    .eq('listing_id', id)
    .maybeSingle();
  if (contact) {
    if (contact.contact_email) values.contactEmail = contact.contact_email as string;
    if (contact.contact_phone) values.contactPhone = contact.contact_phone as string;
    if (contact.representative_name) {
      if (type === 'teacher') { if (!values.name) values.name = contact.representative_name as string; }
      else values.representative = contact.representative_name as string;
    }
  }
  return { values, name: (data.name as string) ?? null, error: null };
}

/**
 * 2026-12-20: 掲載を直す。is_published はここでは触らない（DBの番人が管理者以外の
 * 変更を戻すので、本人が編集しても公開状態は変わらない）。
 */
export async function updateListing(
  type: SearchItem['type'],
  id: string,
  item: SearchItem,
  formValues: Record<string, string | string[]>,
): Promise<{ error: string | null }> {
  if (!supabase) return { error: '現在クラウド保存を利用できません' };
  const row = buildListingRow(item, formValues);
  delete row.legacy_id; // 登録時のIDは変えない
  const { error } = await supabase.from(tableByType[type]).update(row).eq('id', id);
  if (error) return { error: error.message };

  // 2026-12-22: 編集しても運営用の連絡先が古いままだった。メール欄のある種類だけ、ここで揃える。
  const email = str(formValues.contactEmail);
  if (email) {
    const contact = {
      contact_email: email,
      contact_phone: str(formValues.contactPhone) || null,
      representative_name: str(formValues.representative) || privateRealName(type, formValues),
    };
    const { data: updated, error: contactError } = await supabase
      .from('listing_contacts')
      .update(contact)
      .eq('listing_type', type)
      .eq('listing_id', id)
      .select('id');
    if (contactError) return { error: `掲載は保存しましたが、連絡先を保存できませんでした：${contactError.message}` };
    if (!updated || updated.length === 0) {
      // 連絡先の行がまだ無い掲載。持ち主が自分で直したときだけ作る（運営が直したときに運営の名義で作らない）。
      const { data: userData } = await supabase.auth.getUser();
      const { data: owner } = await supabase.from(tableByType[type]).select('profile_id').eq('id', id).maybeSingle();
      const profileId = userData.user?.id;
      if (profileId && owner?.profile_id === profileId) {
        const { error: insertError } = await supabase
          .from('listing_contacts')
          .insert({ listing_type: type, listing_id: id, profile_id: profileId, ...contact });
        if (insertError) return { error: `掲載は保存しましたが、連絡先を保存できませんでした：${insertError.message}` };
      }
    }
  }
  return { error: null };
}
