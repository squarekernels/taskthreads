# 002 Celebrate daily momentum completion

Status: in progress

## Done when

Saving the first session of the day on the last unfinished thread starts a single, screen-wide confetti burst in Expo Go. The sphere’s bubble burst follows the same clock. The user can scroll or navigate throughout the celebration.

## Compatibility and dependency

The project uses Expo SDK 58 and already declares Skia 2.14.0 and Reanimated 4.7.1. Both match the SDK 58 versions included in Expo Go. Use the existing packages and web sphere fallback. [Expo SDK 58 Skia](https://docs.expo.dev/versions/v58.0.0/sdk/skia/) · [Expo SDK 58 Reanimated](https://docs.expo.dev/versions/v58.0.0/sdk/reanimated/)

Integrate this change when the session-save flow lands. At planning time, the thread detail screen has a Record session button without a save action. Implementing session recording is a separate task.

## Implementation

- [x] **Detect completion at save time.** Use the save timestamp and the sphere’s local-day boundaries. Within the SQLite transaction that inserts the session, check whether the target thread is the only thread without a session that day. If so, publish one in-memory completion event after the transaction commits. Keep the sphere’s fill driven by its existing progress query. Opening the app, refreshing progress, or deleting a thread cannot publish the event.
- [x] **Coordinate both effects.** Start confetti on the visible screen at the time of the event. Use that start time for the sphere’s existing 2.4-second bubble burst. Returning to the sphere during the burst shows only its remaining portion. Returning later never replays it. Evaluating each save independently allows a new local day or a newly added thread to qualify again.
- [x] **Draw and clean up the burst.** Generate roughly 30 flecks once per burst in the existing forest, sage, and warm cream palette. Draw them on a transparent, full-screen native Skia canvas outside scrolling content. Use one Reanimated progress value for varied sizes, rotation, starting heights, gentle sideways drift, downward acceleration, and a fade near the end. Make the entire overlay transparent to touch and hidden from accessibility traversal. Skip the burst with Reduce Motion enabled. End it if Reduce Motion becomes enabled or the app backgrounds. Cancel animation work and release particle data and the canvas on completion or unmount.

## Verification

- Exercise the save path with two threads. A session on the first stays quiet, the first session on the final thread triggers once, and another session on either stays quiet. A failed save, reopening at 100%, deletion to 100%, and zero threads must all stay quiet.
- Complete a newly added thread after an earlier celebration and verify a second burst. Repeat across local midnight, including a form opened before midnight and saved afterward. Use the day of the save.
- Run the daily-progress checks, Expo lint, and TypeScript typecheck. Pause for the user’s Expo Go phone check. Save the qualifying session, scroll and navigate back during the fall, and confirm the sphere finishes the same burst. Revisit after it ends to check for replay. Repeat with Reduce Motion enabled and confirm the sphere reaches 100% quietly. Commit the implementation after its checks pass.

Implementation is in place and automated checks pass. Phone verification is pending because the app’s session recording form and save action are not implemented yet; they are explicitly scoped as a separate task.
