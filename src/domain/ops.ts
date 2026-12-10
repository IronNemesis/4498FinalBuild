// Typed calls to authoritative server operations.
import { authenticate, request } from './api'
import { receive, getDB } from './store'
import type { Result } from './types'
type Operations = typeof import('../../supabase/functions/_shared/domain/ops.ts')
export type { BookingInput } from '../../supabase/functions/_shared/domain/ops.ts'
export {
  PASSWORD_RULES,
  passwordProblems,
  hhmm,
} from '../../supabase/functions/_shared/domain/ops.ts'
async function invoke<K extends keyof Operations>(
  name: K,
  ...args: Operations[K] extends (...args: infer P) => unknown ? P : never
): Promise<Operations[K] extends (...args: never[]) => infer R ? R : never> {
  try {
    const data = await request(name, args)
    receive(data)
    return data.result as never
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) } as never
  }
}
export async function login(email: string, password: string): Promise<Result<string>> {
  try {
    await authenticate(email, password)
    const data = await request('snapshot')
    receive(data)
    const user = getDB().users.find((u) => u.email.toLowerCase() === email.toLowerCase())
    if (!user) throw new Error('Account profile unavailable.')
    return { ok: true, value: user.id }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}
export const importBooking = (...args: Parameters<Operations['importBooking']>) =>
  invoke('importBooking', ...args)
export const changeBooking = (...args: Parameters<Operations['changeBooking']>) =>
  invoke('changeBooking', ...args)
export const cancelBookingFromFareHarbor = (
  ...args: Parameters<Operations['cancelBookingFromFareHarbor']>
) => invoke('cancelBookingFromFareHarbor', ...args)
export const assignLesson = (...args: Parameters<Operations['assignLesson']>) =>
  invoke('assignLesson', ...args)
export const openToAvailable = (...args: Parameters<Operations['openToAvailable']>) =>
  invoke('openToAvailable', ...args)
export const claimLesson = (...args: Parameters<Operations['claimLesson']>) =>
  invoke('claimLesson', ...args)
export const acceptLesson = (...args: Parameters<Operations['acceptLesson']>) =>
  invoke('acceptLesson', ...args)
export const acceptAll = (...args: Parameters<Operations['acceptAll']>) =>
  invoke('acceptAll', ...args)
export const recordCallOut = (...args: Parameters<Operations['recordCallOut']>) =>
  invoke('recordCallOut', ...args)
export const coverCallOutLesson = (...args: Parameters<Operations['coverCallOutLesson']>) =>
  invoke('coverCallOutLesson', ...args)
export const removeFromLesson = (...args: Parameters<Operations['removeFromLesson']>) =>
  invoke('removeFromLesson', ...args)
export const validateAvailability = (...args: Parameters<Operations['validateAvailability']>) =>
  invoke('validateAvailability', ...args)
export const saveAvailability = (...args: Parameters<Operations['saveAvailability']>) =>
  invoke('saveAvailability', ...args)
export const saveNote = (...args: Parameters<Operations['saveNote']>) => invoke('saveNote', ...args)
export const editLessonRecord = (...args: Parameters<Operations['editLessonRecord']>) =>
  invoke('editLessonRecord', ...args)
export const rescheduleLesson = (...args: Parameters<Operations['rescheduleLesson']>) =>
  invoke('rescheduleLesson', ...args)
export const cancelLesson = (...args: Parameters<Operations['cancelLesson']>) =>
  invoke('cancelLesson', ...args)
export const markReviewed = (...args: Parameters<Operations['markReviewed']>) =>
  invoke('markReviewed', ...args)
export const createInstructor = (...args: Parameters<Operations['createInstructor']>) =>
  invoke('createInstructor', ...args)
export const reactivateInstructor = (...args: Parameters<Operations['reactivateInstructor']>) =>
  invoke('reactivateInstructor', ...args)
export const resendInvite = (...args: Parameters<Operations['resendInvite']>) =>
  invoke('resendInvite', ...args)
export const updateInstructor = (...args: Parameters<Operations['updateInstructor']>) =>
  invoke('updateInstructor', ...args)
export const sendPasswordReset = (...args: Parameters<Operations['sendPasswordReset']>) =>
  invoke('sendPasswordReset', ...args)
export const setPasswordWithToken = (...args: Parameters<Operations['setPasswordWithToken']>) =>
  invoke('setPasswordWithToken', ...args)
export const advanceClock = (...args: Parameters<Operations['advanceClock']>) =>
  invoke('advanceClock', ...args)
export const resetClock = (...args: Parameters<Operations['resetClock']>) =>
  invoke('resetClock', ...args)
export const setDemoFlag = (...args: Parameters<Operations['setDemoFlag']>) =>
  invoke('setDemoFlag', ...args)
export const setBounce = (...args: Parameters<Operations['setBounce']>) =>
  invoke('setBounce', ...args)
export const setAlertWindow = (...args: Parameters<Operations['setAlertWindow']>) =>
  invoke('setAlertWindow', ...args)
export const clearOutbox = (...args: Parameters<Operations['clearOutbox']>) =>
  invoke('clearOutbox', ...args)
export const undoAction = (...args: Parameters<Operations['undoAction']>) =>
  invoke('undoAction', ...args)
export async function declineLesson(lessonId: string, uid: string): Promise<Result> {
  try {
    const data = await request('declineLesson', [lessonId, uid])
    receive(data)
    return data.result as Result
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}
