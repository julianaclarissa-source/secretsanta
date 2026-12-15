export type Profile = {
  id: string
  email: string
  nickname: string
  photo_url?: string | null
  motto: string
  wishlist: string
  phone?: string | null
  email_verified?: boolean
  notify_sino: boolean
  notify_email_digest: boolean
  notify_operational_email: boolean
  created_at?: string
}

export type Group = {
  id: string
  name: string
  cover_url?: string | null
  invite_code: string
  draw_at?: string | null
  delivery_at?: string | null
  reveal_mode: string
  status: string
  admin_id: string
  my_role?: string
  my_status?: string
  created_at?: string | null
}

export type Member = {
  id: string
  profile: {
    id: string
    nickname: string
    photo_url?: string | null
    motto: string
    wishlist: string
  }
  role: string
  status: string
  assisted_confirm: boolean
  email?: string | null
  phone?: string | null
  wishlist?: string
}

export type Notification = {
  id: string
  type: string
  title: string
  body: string
  group_id?: string | null
  read: boolean
  digest_pending: boolean
  created_at: string
}

export type Assignment = {
  group_id: string
  receiver: {
    id: string
    nickname: string
    photo_url?: string | null
    motto: string
    wishlist: string
  }
  first_revealed_at?: string | null
  reveal_mode: string
}
