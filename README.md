# House of Edtech - Assignment App

A React Native (Expo) application bridging a web portal with a native, high-performance video streaming experience. This project utilizes the **New Architecture** and requires a **Development Build**.

## 🛠 Tech Stack

* **Framework:** Expo SDK 54 (New Architecture Enabled)
* **Routing:** `expo-router` (File-based routing)
* **Styling:** NativeWind (Tailwind CSS) + React Native Paper
* **Video:** `expo-video` (Modern HLS handling)
* **Animations:** `react-native-reanimated`
* **Build Tool:** `expo-dev-client`

---

## 📚 Library Decisions & Justification

### 1. `expo-dev-client` (Development Builds)
I included `expo-dev-client` because this project modifies native configuration that **Expo Go cannot support**.
* **The Reason:** We are using **Deep Linking Schemes** (`houseofedtechassignment://`) and **Advanced Notification Configs** (Custom sounds, channels, and icon settings in `app.json`).
* **The Solution:** These features require `npx expo prebuild` to generate native Android/iOS directories. `expo-dev-client` allows us to run this custom native code while keeping the fast developer experience (Hot Reloading/Fast Refresh) of Expo.

### 2. `nativewind` (Tailwind CSS)
Instead of the traditional `StyleSheet.create` approach, I used NativeWind to bring Tailwind CSS utility classes to React Native.
* **The Benefit:** It drastically reduces boilerplate code. Complex layouts (like the Video Overlay positioning) are handled inline (e.g., `className="absolute inset-0 justify-center"`).
* **Performance:** NativeWind compiles these class names into native styles at build time, ensuring there is no runtime overhead compared to standard styles.

### 3. `react-native-reanimated`
The video player requires a high-performance overlay that doesn't stutter while the video is decoding.
* **UI Thread Execution:** Reanimated runs animations directly on the Native UI thread, completely bypassing the JavaScript thread.
* **Usage Here:**
    * **Auto-Fade Controls:** The controls fade out smoothly (`withTiming`) after 3 seconds of inactivity.
    * **"Like" Animation:** The heart pop-up uses spring physics (`withSpring`) for a natural feel.
    * **Seek Bar:** The progress bar updates smoothly without locking up the app logic.

---

## 🧠 Key Implementation Choices

### 1. Smart Notification Logic (WebView)
Android WebViews often keep running in the background. To prevent "false positive" notifications when the user is on a different tab, I implemented a conditional logic gate:
* **The Logic:** The app checks `isWebViewLoaded && isFocused && !hasNotified`.
* **The Result:** The "Ready to Browse" notification triggers **only** when the user is actively viewing the Home screen.

### 2. Modern HLS Video Player
I selected **`expo-video`** over the legacy `expo-av` for better stability with HLS streams.
* **Debounced Seeking:** A custom `useRef` timer manages the seek buttons. The command is sent to the native player only after the user stops tapping (300ms delay).

---

## ⚠️ Important: Development Build Required

**Do not use Expo Go.**
This app requires a **Development Build** because:
1.  **Deep Linking:** The custom URI scheme must be registered in the native Android Manifest.
2.  **Notifications:** Custom notification channels and sounds require native build steps.

---

## 🚀 Getting Started

1.  **Install dependencies:**
    ```bash
    npm install
    ```

2.  **Prebuild the native directories:**
    ```bash
    npx expo prebuild
    ```

3.  **Run on Emulator/Device (Development Build):**
    * **Android:**
        ```bash
        npx expo run:android
        ```
    * **iOS:**
        ```bash
        npx expo run:ios
        ```

4.  **Test Deep Link (Terminal):**
    Once the app is running, run this in a separate terminal to test the routing:
    ```bash
    npx uri-scheme open "houseofedtechassignment://video" --android
    ```

---

## 📂 Project Structure

* **`app/_layout.tsx`**: Sets up global providers (Theme, Safe Area).
* **`app/(tabs)/index.tsx`**: The WebView portal with smart notification logic.
* **`app/(tabs)/video.tsx`**: The HLS player with custom Reanimated overlay.
* **`app.json`**: Configured for Deep Linking, New Architecture, and React Compiler.
