/** Les thèmes lus en dernier au serveur : leur groupe et leur image, pour qui n'a que leur `id` */
import { parentOf } from '@/lib/game/subThemes'
import type { CategoryInfo } from '@/types'

let known = new Map<string, CategoryInfo>()

export function rememberThemes(infos: CategoryInfo[]) {
  known = new Map(infos.map((info) => [info.id, info]))
}

/** Le thème, ou celui d'un sous-thème */
export const knownTheme = (id: string) => known.get(parentOf(id))
