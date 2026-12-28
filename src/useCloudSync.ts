import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { User } from 'firebase/auth'
import { db } from './firebase'
import { migratePersistedData } from './persistence'
import {
  CloudChangedError,
  createRevision,
  decideSync,
  getFingerprint,
  readCloudCopy,
  readReplacedCopies,
  readSyncBase,
  saveReplacedCopy,
  uploadCloudCopy,
  withPendingRevision,
  writeSyncBase,
  type CloudCopy,
  type SyncBase,
} from './sync'
import type { PersistedDataV4 } from './types'

const UPLOAD_DELAY_MS = 1200
const RETRY_DELAY_MS = 60_000

type Phase = 'off' | 'checking' | 'ready' | 'conflict' | 'failed'

function formatNow() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

/**
 * Keeps the device and cloud copies in step.
 * `applyData` must save the data on the device before returning.
 */
export function useCloudSync(
  user: User | null,
  data: PersistedDataV4,
  applyData: (data: PersistedDataV4) => void,
  initialStatus: string,
) {
  const [phase, setPhase] = useState<Phase>('off')
  const [syncStatus, setSyncStatus] = useState(initialStatus)
  const [syncProblem, setSyncProblem] = useState('')
  const [conflictCloud, setConflictCloud] = useState<CloudCopy | null>(null)
  const [replacedCopies, setReplacedCopies] = useState(readReplacedCopies)
  const [checkCount, setCheckCount] = useState(0)
  const [uploadCount, setUploadCount] = useState(0)

  const baseRef = useRef<SyncBase | null>(null)
  const baseLoadedRef = useRef(false)
  if (!baseLoadedRef.current) {
    baseRef.current = readSyncBase()
    baseLoadedRef.current = true
  }
  const uploadingRef = useRef(false)
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const dataRef = useRef(data)
  dataRef.current = data
  const applyDataRef = useRef(applyData)
  applyDataRef.current = applyData

  const uid = user?.uid ?? null
  const updatedBy = user?.email || uid || ''
  const fingerprint = useMemo(() => getFingerprint(data), [data])

  const setBase = (base: SyncBase) => {
    baseRef.current = base
    writeSyncBase(base)
  }

  const requestCheck = useCallback(() => {
    // Don't replace an open question while the user is reading it.
    if (phaseRef.current !== 'off' && phaseRef.current !== 'conflict') setCheckCount((count) => count + 1)
  }, [])

  // Compare both copies on sign-in, and again whenever a check is requested.
  useEffect(() => {
    setConflictCloud(null)
    if (!uid) {
      setPhase('off')
      setSyncProblem('')
      return undefined
    }

    let cancelled = false
    const baseAtStart = baseRef.current
    setPhase('checking')
    setSyncStatus('Checking cloud data…')

    readCloudCopy(db, uid).then((cloud) => {
      if (cancelled) return
      if (uploadingRef.current) {
        // The upload does its own check for cloud changes.
        setPhase('ready')
        return
      }
      if (baseRef.current !== baseAtStart) {
        // An upload finished while we were reading, so this copy may be out of date.
        setCheckCount((count) => count + 1)
        return
      }

      let decision = decideSync(dataRef.current, cloud, baseRef.current, uid)
      if (decision === 'use-cloud-dates') {
        try {
          setReplacedCopies(saveReplacedCopy('device', dataRef.current))
        } catch (error) {
          // Without a backup, leave the choice to the user.
          console.error(error)
          decision = 'conflict'
        }
      }
      if (decision === 'conflict') {
        setConflictCloud(cloud)
        setPhase('conflict')
        setSyncProblem('')
        setSyncStatus('Choose which copy to keep')
        return
      }

      if ((decision === 'load-cloud' || decision === 'use-cloud-dates') && cloud.data) {
        applyDataRef.current(cloud.data)
        setBase({ uid, fingerprint: getFingerprint(cloud.data), knownTokens: [cloud.token] })
        setSyncStatus(decision === 'use-cloud-dates' ? 'Workout dates corrected from the cloud copy' : 'Cloud data loaded')
      } else if (decision === 'in-sync') {
        setBase({ uid, fingerprint: getFingerprint(dataRef.current), knownTokens: [cloud.token] })
        setSyncStatus(`Firebase synced ${formatNow()}`)
      } else {
        setBase({ uid, fingerprint: '', knownTokens: [cloud.token] })
        setSyncStatus('Uploading this device’s data…')
      }
      setSyncProblem('')
      setPhase('ready')
    }).catch((error) => {
      if (cancelled) return
      console.error(error)
      setPhase('failed')
      setSyncStatus('Cloud sync unavailable')
      setSyncProblem('Couldn’t reach your cloud copy. Your data is saved on this device, and sync will retry.')
    })

    return () => {
      cancelled = true
    }
  }, [uid, checkCount])

  // Upload changes shortly after the user stops typing.
  useEffect(() => {
    const base = baseRef.current
    if (phase !== 'ready' || !uid || base?.uid !== uid || fingerprint === base.fingerprint) return undefined
    // Finishing an upload re-runs this effect, which picks up anything entered meanwhile.
    if (uploadingRef.current) return undefined

    const timer = window.setTimeout(async () => {
      const payload = dataRef.current
      const revision = createRevision()
      const pendingBase = withPendingRevision(base, revision)
      uploadingRef.current = true
      setBase(pendingBase)
      setSyncStatus('Syncing to Firebase…')

      try {
        await uploadCloudCopy(db, base, payload, revision, updatedBy)
        if (baseRef.current === pendingBase) {
          setBase({ uid, fingerprint: getFingerprint(payload), knownTokens: [revision] })
          setSyncStatus(`Firebase synced ${formatNow()}`)
          setSyncProblem('')
        }
        uploadingRef.current = false
        setUploadCount((count) => count + 1)
      } catch (error) {
        uploadingRef.current = false
        if (error instanceof CloudChangedError) {
          requestCheck()
          return
        }
        console.error(error)
        if (baseRef.current !== pendingBase) return
        setSyncStatus('Firebase sync failed')
        setSyncProblem('Your latest changes haven’t reached the cloud. They are saved on this device, and sync will retry.')
      }
    }, UPLOAD_DELAY_MS)

    return () => window.clearTimeout(timer)
  }, [phase, uid, updatedBy, fingerprint, uploadCount, checkCount, requestCheck])

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') requestCheck()
    }
    window.addEventListener('online', requestCheck)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', requestCheck)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [requestCheck])

  useEffect(() => {
    if (!syncProblem || !uid) return undefined
    const timer = window.setInterval(requestCheck, RETRY_DELAY_MS)
    return () => window.clearInterval(timer)
  }, [syncProblem, uid, requestCheck])

  const resolveConflict = (keep: 'device' | 'cloud') => {
    if (!conflictCloud || !uid) return

    try {
      if (keep === 'cloud') setReplacedCopies(saveReplacedCopy('device', dataRef.current))
      else if (conflictCloud.data) setReplacedCopies(saveReplacedCopy('cloud', conflictCloud.data))
    } catch (error) {
      console.error(error)
      setSyncProblem('Couldn’t save a backup of the other copy, so nothing was changed. Export a backup, then free up browser storage.')
      return
    }

    if (keep === 'cloud') {
      const next = conflictCloud.data ?? migratePersistedData(null)
      applyDataRef.current(next)
      setBase({ uid, fingerprint: getFingerprint(next), knownTokens: [conflictCloud.token] })
      setSyncStatus('Cloud data loaded')
    } else {
      setBase({ uid, fingerprint: '', knownTokens: [conflictCloud.token] })
      setSyncStatus('Uploading this device’s data…')
    }
    setConflictCloud(null)
    setSyncProblem('')
    setPhase('ready')
  }

  return { syncStatus, setSyncStatus, syncProblem, conflictCloud, resolveConflict, replacedCopies }
}
