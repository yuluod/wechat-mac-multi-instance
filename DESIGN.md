# WeChat Multi design notes

Desktop targets: macOS, Windows and Linux. The interface is compact, keyboard-accessible and uses semantic theme tokens only.

Motion inventory:

- Button hover/press: native state styles plus a 150 ms color transition.
- Busy state: indeterminate progress indicator with `animate-pulse`; disabled under reduced motion.
- Status changes: content updates in place without layout motion; no decorative animation.
