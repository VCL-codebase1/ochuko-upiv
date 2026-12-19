# OCHUKO — connected account selection

This drop-in implementation matches the approved joined, diagonal photo montage.
The three photo panels share two vector boundaries with alternating slopes. Each
role has its own native accessible radio control and the thin angled areas
respond through SVG polygons. Only the selected panel is outlined. No role is
selected on entry. Existing account-type IDs, onContinue callback, Inter
typography, logo, and GradientButton are preserved.

## Install on Windows

1. Stop Metro (Ctrl+C). From C:\ochuko, run:

   ```powershell
   pnpm --filter @ochuko/mobile exec expo install react-native-svg
   ```

2. Extract this ZIP into a temporary location. Copy its apps/mobile/assets/auth/
   account-types directory and the two TypeScript files under apps/mobile/src/
   features/auth/screens into the matching directories in C:\ochuko. Replace
   the existing AccountTypeScreen.tsx only after reviewing the diff. Keep your
   existing logo, typography, button and navigation code unchanged.

3. In your RootNavigator.tsx AccountType route, pass the optional new back
   callback to the screen, keeping the existing onContinue switch:

   ```tsx
   <AccountTypeScreen
     onBack={() => navigation.goBack()}
     onContinue={(accountType) => {
       // Keep the existing consumer/business/professional routing here.
     }}
   />
   ```

4. Run:

   ```powershell
   pnpm exec prettier --write apps/mobile/src/features/auth/screens/AccountTypeScreen.tsx apps/mobile/src/features/auth/screens/accountTypeGeometry.ts
   pnpm --filter @ochuko/mobile typecheck
   pnpm exec eslint apps/mobile
   pnpm --filter @ochuko/mobile test:unit
   pnpm --filter @ochuko/mobile exec expo start --go --clear
   ```

## Device review

- Verify all three photographs load and no white gaps appear at the diagonal seams.
- Tap the left, right, middle, and near each seam of every role.
- Check the teal outline and checkmark follow the selected role, and Continue is
  disabled when the screen first opens.
- Continue as Consumer should open the existing registration form; other routes
  retain their current behavior.
- Test smaller Android devices and iPhone, rotation, larger system text,
  TalkBack/VoiceOver, back navigation, and scroll to footer.
- If older tests match the previous dynamic button label, update them to match
  the stable Continue label or use the preserved testID.

JPEG backgrounds are 1200x600, optimized for static SVG raster loading on both
platforms. Original branding and existing dependencies are assumed based on
your prior code. No repository was changed here. Geometry was checked
independently; full app compilation and device testing require your project.
