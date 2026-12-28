export type ExerciseImage = {
  thumbnailUrl: string
  fullsizeUrl: string
}

/**
 * Images bundled in public/exercises, usually the start and end positions. Sources are in CREDITS.md there.
 * Look at each image before adding it: it must show this exact exercise.
 */
const bundledImages: Record<string, string[]> = {
  'Ab Rollout': ['ab-rollout-0.jpg', 'ab-rollout-1.jpg'],
  'Adductor Machine': ['adductor-machine-0.jpg', 'adductor-machine-1.jpg'],
  'Band Pull-Apart': ['band-pull-apart-0.jpg', 'band-pull-apart-1.jpg'],
  'Banded Lateral Walk': ['banded-lateral-walk-0.jpg', 'banded-lateral-walk-1.jpg'],
  'Bench Press': ['bench-press-0.jpg', 'bench-press-1.jpg'],
  'Bent-Knee Fall-Out': ['bent-knee-fall-out-0.svg', 'bent-knee-fall-out-1.svg'],
  'Box Squat': ['box-squat-0.jpg', 'box-squat-1.jpg'],
  'Cable Chest Fly': ['cable-chest-fly-0.jpg', 'cable-chest-fly-1.jpg'],
  'Cable Crunch': ['cable-crunch-0.jpg', 'cable-crunch-1.jpg'],
  'Cable Glute Kickback': ['cable-glute-kickback-0.jpg', 'cable-glute-kickback-1.jpg'],
  'Cable Woodchop': ['cable-woodchop-0.jpg', 'cable-woodchop-1.jpg'],
  'Calf Raise': ['calf-raise-0.jpg', 'calf-raise-1.jpg'],
  'Calf Stretch': ['calf-stretch-0.jpg', 'calf-stretch-1.jpg'],
  'Cat Stretch': ['cat-stretch-0.jpg', 'cat-stretch-1.jpg'],
  'Chest-Supported Row': ['chest-supported-row-0.jpg', 'chest-supported-row-1.jpg'],
  "Child's Pose": ['childs-pose-0.jpg'],
  'Close-Grip Bench Press': ['close-grip-bench-press-0.jpg', 'close-grip-bench-press-1.jpg'],
  'Cross-Body Rear Delt Stretch': ['cross-body-rear-delt-stretch-0.jpg'],
  'Dead Bug': ['dead-bug-0.jpg', 'dead-bug-1.jpg'],
  'Doorway Pec Stretch': ['doorway-pec-stretch-0.svg'],
  'Dumbbell Curl': ['dumbbell-curl-0.jpg', 'dumbbell-curl-1.jpg'],
  'Face Pull': ['face-pull-0.jpg', 'face-pull-1.jpg'],
  "Farmer's Carry": ['farmers-carry-0.jpg'],
  'Figure 4 Glute Stretch': ['figure-4-glute-stretch-0.jpg'],
  'Foam Roll - ITB / Glutes': ['foam-roll-itb-glutes-0.jpg', 'foam-roll-itb-glutes-1.jpg'],
  'Forearm Stretch': ['forearm-stretch-0.jpg'],
  'Glute Bridge': ['glute-bridge-0.jpg', 'glute-bridge-1.jpg'],
  'Goblet Squat': ['goblet-squat-0.jpg', 'goblet-squat-1.jpg'],
  'Hammer Curl': ['hammer-curl-0.jpg', 'hammer-curl-1.jpg'],
  'Hamstring Curl': ['hamstring-curl-0.jpg', 'hamstring-curl-1.jpg'],
  'Hanging Knee Raise': ['hanging-knee-raise-0.jpg', 'hanging-knee-raise-1.jpg'],
  'Hip 90/90 Stretch': ['hip-90-90-stretch-0.svg'],
  'Hip Abductor': ['hip-abductor-0.jpg', 'hip-abductor-1.jpg'],
  'Hip Flexor Stretch': ['hip-flexor-stretch-0.jpg', 'hip-flexor-stretch-1.jpg'],
  'Hip Thrust / Glute Bridge': ['hip-thrust-glute-bridge-0.jpg', 'hip-thrust-glute-bridge-1.jpg'],
  'Incline Dumbbell Press': ['incline-dumbbell-press-0.jpg', 'incline-dumbbell-press-1.jpg'],
  'Incline Treadmill Walk': ['incline-treadmill-walk-0.jpg', 'incline-treadmill-walk-1.jpg'],
  'Indoor Cycling': ['indoor-cycling-0.jpg', 'indoor-cycling-1.jpg'],
  'Lat Pulldown': ['lat-pulldown-0.jpg', 'lat-pulldown-1.jpg'],
  'Lat Stretch': ['lat-stretch-0.jpg', 'lat-stretch-1.jpg'],
  'Lateral Raise': ['lateral-raise-0.jpg', 'lateral-raise-1.jpg'],
  'Leg Extension': ['leg-extension-0.jpg', 'leg-extension-1.jpg'],
  'Leg Press': ['leg-press-0.jpg', 'leg-press-1.jpg'],
  'Lying Hamstring Stretch': ['lying-hamstring-stretch-0.jpg'],
  'Lying Tricep Extension': ['lying-tricep-extension-0.jpg', 'lying-tricep-extension-1.jpg'],
  'Machine Chest Press': ['machine-chest-press-0.jpg', 'machine-chest-press-1.jpg'],
  'Overhead Tricep Extension': ['overhead-tricep-extension-0.jpg', 'overhead-tricep-extension-1.jpg'],
  'Overhead Tricep Stretch': ['overhead-tricep-stretch-0.jpg'],
  'Pelvic Tilt': ['pelvic-tilt-0.svg', 'pelvic-tilt-1.svg'],
  'Pigeon Pose': ['pigeon-pose-0.svg'],
  'Plank': ['plank-0.jpg'],
  'Preacher Curl': ['preacher-curl-0.jpg', 'preacher-curl-1.jpg'],
  'Reverse Lunge (Supported)': ['reverse-lunge-supported-0.jpg', 'reverse-lunge-supported-1.jpg'],
  'Rowing Intervals': ['rowing-machine-0.jpg', 'rowing-machine-1.jpg'],
  'Rowing Machine': ['rowing-machine-0.jpg', 'rowing-machine-1.jpg'],
  'Rowing Machine / Incline Walk': ['rowing-machine-0.jpg', 'incline-treadmill-walk-0.jpg'],
  'Seated Cable Row': ['seated-cable-row-0.jpg', 'seated-cable-row-1.jpg'],
  'Seated Calf Raise': ['seated-calf-raise-0.jpg', 'seated-calf-raise-1.jpg'],
  'Seated Hamstring Stretch': ['seated-hamstring-stretch-0.jpg'],
  'Seated Shoulder Press': ['seated-shoulder-press-0.jpg', 'seated-shoulder-press-1.jpg'],
  'Seated Spinal Stretch': ['seated-spinal-stretch-0.jpg', 'seated-spinal-stretch-1.jpg'],
  'Shoulder Circles': ['shoulder-circles-0.jpg', 'shoulder-circles-1.jpg'],
  'Side Neck Stretch': ['side-neck-stretch-0.jpg'],
  'Side-Lying Quad Stretch': ['side-lying-quad-stretch-0.jpg'],
  'Single Arm Dumbbell Row': ['single-arm-dumbbell-row-0.jpg', 'single-arm-dumbbell-row-1.jpg'],
  'Single Knee-to-Chest': ['single-knee-to-chest-0.jpg', 'single-knee-to-chest-1.jpg'],
  'Single-Leg Press (Light)': ['single-leg-press-0.svg'],
  'Single-Leg RDL': ['single-leg-rdl-0.jpg', 'single-leg-rdl-1.jpg'],
  'Ski Erg': ['ski-erg-0.svg', 'ski-erg-1.svg'],
  'Soleus Stretch': ['soleus-stretch-0.jpg'],
  'Standing Biceps Stretch': ['standing-biceps-stretch-0.jpg'],
  'Standing Hip Flexor Stretch': ['standing-hip-flexor-stretch-0.jpg', 'standing-hip-flexor-stretch-1.jpg'],
  'Standing Trunk Rotation': ['standing-trunk-rotation-0.jpg', 'standing-trunk-rotation-1.jpg'],
  'Step-Ups (Low Box)': ['step-ups-low-box-0.jpg', 'step-ups-low-box-1.jpg'],
  'Triceps Pushdown': ['triceps-pushdown-0.jpg', 'triceps-pushdown-1.jpg'],
  'Upper Back Stretch': ['upper-back-stretch-0.jpg'],
  'Wall Sit': ['wall-sit-0.svg'],
}

/** Remote images, as inline and fullsize pairs, for exercises with no better bundled match. */
const remoteImages: Record<string, string[]> = {
  'Assault Bike Intervals': [
    'https://commons.wikimedia.org/wiki/Special:FilePath/Assault_Bike_Spartan_Games_2.jpg',
  ],
  'Bicycle Crunch': [
    'https://images.openai.com/static-rsc-4/dUya83V5o_T1rhf01rPpsIzaiLeObavEDjTlhYCX-uR7vluDfHVxuqs4FOQ006egFHJpEVFlLZU6Veo4F91SOvgWldsqmrI796iM2DmhknQXEdIgNTrSOH1duaVNjS6G_GM40pfcc5aB70MDrxus-RjtSUW4MKq3vf2x3UtQUZ0?purpose=inline',
    'https://images.openai.com/static-rsc-4/h4S5gVASVkD_DTxJ0wK5n4JP4FV93Lf8G0fzFAOZQC_sFCR1nOXKep3MsvSUUHUYvXODU4E3aa_1_HTWPWLu1c6vpArzZvhsacbnKcqtCYWkIlRZlIE7j2WCFvMpfJRvrAGK5EOqbyu51eHLBfDSsl8j-ZBSwLXHvCIJ4MID5xHi_-wGiYug-TmJvc_eNJZC?purpose=fullsize',
    'https://images.openai.com/static-rsc-4/a7OZy2F7hsY2N4uUXSIcIo5U-donGigqd9fG4Wh1th7A4W2tk3TZFH1zAPBTxGco7wXCBG7UaSDTvAzqJVvdH6D47Rhzxj2w0iv8IRZbBAEAmlSKU9F5ABvx9hGJWAsehVssP6GxR_aApY8zM1xdo--gyl1UqQZyU3hRg40Vb5k?purpose=inline',
    'https://images.openai.com/static-rsc-4/ex5MRYCalLI-PNv5HYyPzhz6Hr4x82bZze3Aw0kdVBxO2qVKp_c2FPPfaHo3Du9-v_cruEgY_FzOIYu6oSBQ4yQAT8DE17qt6TGahSVRktYCg6gmuP9oEkBC2KtHQHa3AACbmEEWAMosqyHddYhfpmi_TXehxuz8aO6fWgfJwFfVl3SNa11HOMd-H221v_Fb?purpose=fullsize',
    'https://images.openai.com/static-rsc-4/LeN6We7WtQk62SyZtufUrHoCNZJjT1gMCM8Km8xOFAaBPvP9SBeHD4ZnkgpU95zTIN-ZjhTXsRHZfc3j8J9inNOwuJdEwnYCwVTNt4rEkgMLm1zoYz4cFfdhEhRMJ6AwM285MMTbYnAmw9edqee11Qn97fl1IIaSTuK9VOyM8ZM?purpose=inline',
    'https://images.openai.com/static-rsc-4/Bdic6kGzlVjsQaDTLEY_CtUivweqeCFcVc3MoqKRKRuVADXDbISBryJUKwfAhwwSlkAPuF5DoVGglthRwdJ0xnrsfwQFcI4L0kmfKaRqAxqJJuaEUPpSZPlO_fgsh97XtXFsygbqhPP5Nys9vRRzja21Lb2ubSNz5DNR7wGKapyyQIjrPaLCAhPeKWbW-_Rt?purpose=fullsize',
  ],
  'Romanian Deadlift': [
    'https://images.openai.com/static-rsc-4/iVyB9B2gW-lscSYwBnYEDVE4mYa8AuhFzo4ywVBDnMmd3oZDoD0KGjHKArJsq1VmMJjfgPrpZVuVl94SC9uPK99rRpgf0ucjboEWCOB6qm4QsYQEelNcl4GM1I8bvvWkFTNThjASAs4djVSS10-K_B30mWqSFdChWdKBRjiz2Ck?purpose=inline',
    'https://images.openai.com/static-rsc-4/IaQlqPD0XD3QnHsNugy05TQPqIEn4sEFP7Z4zZ3ZqMwY3MJ-4wS5GpVS_nE-4nBZT8UnYY3csuAKFH4qxobfEMIpACAmbCqTTdGPLzS4bMs59LHAqr04aiV-z5Xl1wjzBMm2xQLZ0bAy-tdjQSxRCMPX58YZryZd2DZu4-IbCFP9ca_pWwVtOb1eOhHOPbLI?purpose=fullsize',
    'https://images.openai.com/static-rsc-4/745c61XIBl8ejvmEz6VgMbw4c7Y8ardVYQcWHDnrjaOyaHalS-pmzUI_riaIq28hNhgOVSOl9R1-Fyh4ZfvPjyhZGXOd4a6ik1BuCF15cM-8UlA48JCeJAY57rGspjbVdivixxWpFfv6BDqsNSBXgdNiQ1OnqAmLd2AAUOmXcrI?purpose=inline',
    'https://images.openai.com/static-rsc-4/DDatK3dd2uX_eTT6YebdR4VSJQKC2kZ3mGxN5wlkVgElvT3GluuBjQXS1ihaxhfOkhGeNtcl5i_nvzWHyUmXrD7_78KykBqs9aD2TJb6GSU-9mRKx3o2GiiPy_SOWZXKI8cUSicBgeMsYlx_M5RFaRIQbVRyTo76qfL2iu8rznKww-FOBTvA8qrldYlrjXIK?purpose=fullsize',
    'https://images.openai.com/static-rsc-4/LjCHTgTn9HQ1-YmCO-4LzP3WS46Uo9LSC_NI0LStBrEdtPo1IsuHpTiZVFf0NGc23hLD1qjMB5jD_ihvH0D_szYGXTzVnvSImgAPSV5rDPLqgcLdTIo_1opdC0V86ORcPi1NPq5cwbu3WI-HfI0JueqyOhRchemV3-6GsIflBOs?purpose=inline',
    'https://images.openai.com/static-rsc-4/yf114SXf_hNlODEw_dkd4ePWtYzZE8OyWbiiRQOKtZPP_YBz49QbquPrGUdT9dCH4X2toqvbT0XceNro6zI9K_ymQap2OOkcux8xEV9Bg3FjQD-jvMmfGQ63nWrT2L9bxz0z2LzdUbf0H2ThfRAeUjI2gUUKFNwV1gSUYlqLb6UPuQ4KppOTfc_EFgYI2WMf?purpose=fullsize',
  ],
  'Side-Lying Leg Raise': [
    'https://images.openai.com/static-rsc-4/B7DHQXgkdq5o9o-NCQDALyp6uZNjQf1k6x6M99EOZV1tOvDbhAy4c9tcsgZIoBYT_QIDhWOxwj1SzeIyPmuUuT8VcKwxiFNE3W04UMZCPnIbWOs7okLX3f-18VJ1hdbva_hFi6_9S9hOc_hl1Hbi4mfTO4_FgZP6PWxDHFQ-jbE?purpose=inline',
    'https://images.openai.com/static-rsc-4/sqei_HZXm5g4DSS1eJ-AtYxNNiTACmD_DGL4l01IutawAI6psuakYxL4amJ1ImuSAU3WlpppHaOBECVJJqbidlGF2mKhRj-QNXqZ5GzQmt7dnR9D50TaY84N7nz4sKI7qe0gqJUPIEPwcQ0RDKwPIwo2l4G4edGWr7OICpAu1DMFWN_U36uDf74Lh52TQWYC?purpose=fullsize',
    'https://images.openai.com/static-rsc-4/VoXHcSxrExDO4luk5GfFTxG4aD811aqa3iu1sIy-1If1fbWCfiw7TRjeLiCEGYryQBSXKWeWK9xalb3GUHvHg5_4d6S-vVmAeszgQ18-pWNcBHot9Ymv_PvAhRodkD4FVTe7NQPHYyv9tSj8Q29n5NIIXC0wWIT-UQaO9pPVyW4?purpose=inline',
    'https://images.openai.com/static-rsc-4/k5RKq-Y-Wdn1VMdtyHFqrPUVsX8i-Qb6P4HK4dDT85ssdhRr849C7DjZ4W00FS7-NIFn-w8NTYTKJwpoofyUtEHZfUqIl9ivNA30UpN3t1EwmYCLcwwTivZz9s5yt0A_ZMXoS9gz-8r1tveILglMfXc0WQj8-kH8l2Ck-J_ox4ebPzfiObuaBMFgVflmy7S9?purpose=fullsize',
    'https://images.openai.com/static-rsc-4/YPFf_L6uHwhGA6UaP7GQUpuPHC1ySv0mv7h33VYxEKpqp_CJKHL1aTANLik5Wq3fTmxvTQ_lWTTFPsI0ZFW6Qf6Ez5VjTwdfkYkWZX-R-cle7WedWBtucNiDdQB9jNYkIEjpGfirTFjAPY9WV2hD5CS0DWZkwID5J3eP-lkAkZk?purpose=inline',
    'https://images.openai.com/static-rsc-4/40fSScQjMiw68KQ8xOdKz7eSaZfE_SRV6_ptyjJBVtghHhkpI6qZSMtBAvLbZQvDSY3DVHtXaAF3uMRHwCOhhV2McBiB5ER9ZR7WegZ3yB4ug-OnnTyGSMn0-KbYEoizAKRNU8NdPGS09XUh80bkoHshw_brEV4IHoiYa5DRawQ4eP1ST7zezBLRVRpVLiFu?purpose=fullsize',
  ],
}

function getImagePurpose(url: string) {
  if (url.includes('purpose=inline')) return 'inline'
  if (url.includes('purpose=fullsize')) return 'fullsize'
  return 'default'
}

export function getExerciseImages(name: string): ExerciseImage[] {
  const bundled = bundledImages[name]
  if (bundled) {
    return bundled.map((file) => {
      const url = `${import.meta.env.BASE_URL}exercises/${file}`
      return { thumbnailUrl: url, fullsizeUrl: url }
    })
  }

  const urls = remoteImages[name] ?? []
  const images: ExerciseImage[] = []

  for (let index = 0; index < urls.length; index += 1) {
    const currentUrl = urls[index]
    const currentPurpose = getImagePurpose(currentUrl)

    if (currentPurpose === 'fullsize') continue

    if (currentPurpose === 'inline') {
      const nextUrl = urls[index + 1]
      const nextPurpose = nextUrl ? getImagePurpose(nextUrl) : 'default'

      images.push({
        thumbnailUrl: currentUrl,
        fullsizeUrl: nextPurpose === 'fullsize' ? nextUrl : currentUrl,
      })

      if (nextPurpose === 'fullsize') index += 1
      continue
    }

    images.push({
      thumbnailUrl: currentUrl,
      fullsizeUrl: currentUrl,
    })
  }

  const deduped = images.filter((image, index, collection) => {
    return collection.findIndex((candidate) => candidate.thumbnailUrl === image.thumbnailUrl) === index
  })

  return deduped.slice(0, 3)
}
