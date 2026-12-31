SkillUp Pro — Android signing key
=================================
File:        skillup-release.keystore
Alias:       skillup
Key alg:     RSA 2048, SHA256withRSA
Validity:    10,000 days (generated 2026-12-30)
Store/key password: NOT in this file. It is in the password vault as
            "SkillUp Pro APK signing keystore" (a one-time copy link was
            given to Heba). Keep a copy in the vault before deleting anything.

Why this matters: an APK update can only be installed over an existing install
if it is signed with the same key. Losing this file means the app can never be
updated on devices that already have it.

To build a signed release APK, place the keystore at
android/app/skillup-release.keystore in the repo and provide the password
through the environment (see android/README.md).
