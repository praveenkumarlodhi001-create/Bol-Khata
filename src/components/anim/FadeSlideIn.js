import { useEffect, useRef } from 'react'
import { Animated, AccessibilityInfo } from 'react-native'

// instant = bina animation seedha dikhao (lambi list me sirf shuru ke cards animate hote hain, taaki 200+ grahak par bhi smooth rahe)
export default function FadeSlideIn({ children, delay = 0, style, distance = 12, duration = 260, instant = false }) {
  const progress = useRef(new Animated.Value(instant ? 1 : 0)).current
  useEffect(() => {
    if (instant) return undefined
    let active = true
    AccessibilityInfo.isReduceMotionEnabled().then(reduce => {
      if (!active) return
      Animated.timing(progress, { toValue: 1, delay: reduce ? 0 : delay, duration: reduce ? 100 : duration, useNativeDriver: true }).start()
    }).catch(() => Animated.timing(progress, { toValue: 1, delay, duration, useNativeDriver: true }).start())
    return () => { active = false; progress.stopAnimation() }
  }, [delay, duration, progress, instant])
  return <Animated.View style={[style, { opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }] }]}>{children}</Animated.View>
}
