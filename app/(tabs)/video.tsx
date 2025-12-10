import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useVideoPlayer, VideoView } from "expo-video";
import { useCallback, useEffect, useRef, useState } from "react";
import { Dimensions, Text, TouchableOpacity, View } from "react-native";
import { ActivityIndicator, TouchableRipple } from "react-native-paper";
import Reanimated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Define multiple streams for switching
const VIDEO_STREAMS = [
  {
    title: "Mux HLS Test",
    url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
  },
  {
    title: "Tears of Steel",
    url: "https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8",
  },
  {
    title: "Apple BipBop",
    url: "https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8",
  },
];

const { width, height } = Dimensions.get("window");

const formatTime = (seconds: number) => {
  if (!seconds) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
};

export default function VideoScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const videoViewRef = useRef<VideoView>(null);

  const [currentStreamIndex, setCurrentStreamIndex] = useState(0);
  const currentStream = VIDEO_STREAMS[currentStreamIndex];
  const [likedIndices, setLikedIndices] = useState<Set<number>>(new Set());
  const isLiked = likedIndices.has(currentStreamIndex);

  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  const heartScale = useSharedValue(0);
  const controlOpacity = useSharedValue(1);

  const player = useVideoPlayer(currentStream.url, (p) => {
    p.loop = true;
    p.muted = isMuted;
    p.play();
  });

  // This tricks the React Compiler into allowing mutations, because Refs are mutable by design.
  const playerRef = useRef(player);
  // Keep ref in sync
  if (playerRef.current !== player) {
    playerRef.current = player;
  }

  const handleSwitchStream = () => {
    setIsLoading(true);
    setCurrentTime(0);
    setDuration(0);
    setCurrentStreamIndex(
      (prevIndex) => (prevIndex + 1) % VIDEO_STREAMS.length
    );
  };

  const isPlayingRef = useRef(isPlaying);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetControlTimeout = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    timeoutRef.current = setTimeout(() => {
      if (isPlayingRef.current) {
        controlOpacity.value = withTiming(0);
      }
    }, 3000);
  }, [controlOpacity]);

  const seekDebounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const accumulatedSeek = useRef<number>(0);

  const performDebouncedSeek = useCallback(
    (amount: number) => {
      accumulatedSeek.current += amount;

      if (seekDebounceTimer.current) clearTimeout(seekDebounceTimer.current);

      controlOpacity.value = withTiming(1);
      resetControlTimeout();

      seekDebounceTimer.current = setTimeout(() => {
        if (accumulatedSeek.current !== 0) {
          playerRef.current.seekBy(accumulatedSeek.current);
          if (isPlayingRef.current) playerRef.current.play();
          accumulatedSeek.current = 0;
        }
      }, 300);
    },
    [resetControlTimeout, controlOpacity]
  );

  const skipBackward = () => performDebouncedSeek(-10);
  const skipForward = () => performDebouncedSeek(10);

  const toggleMute = () => {
    const newMutedState = !isMuted;
    playerRef.current.muted = newMutedState;
    setIsMuted(newMutedState);
    resetControlTimeout();
  };

  const togglePlayPause = () => {
    if (playerRef.current.playing) {
      playerRef.current.pause();
    } else {
      playerRef.current.play();
    }
  };

  const toggleFullscreen = () => {
    if (videoViewRef.current) {
      videoViewRef.current.enterFullscreen();
    }
  };

  const handleLike = () => {
    const willBeLiked = !isLiked;
    setLikedIndices((prevSet) => {
      const newSet = new Set(prevSet);
      if (willBeLiked) newSet.add(currentStreamIndex);
      else newSet.delete(currentStreamIndex);
      return newSet;
    });

    if (willBeLiked) {
      heartScale.value = withSequence(
        withSpring(1.2),
        withDelay(500, withTiming(0))
      );
    }
  };

  const handleTap = () => {
    const nextValue = controlOpacity.value === 1 ? 0 : 1;
    controlOpacity.value = withTiming(nextValue);
    if (nextValue === 1) resetControlTimeout();
  };

  useEffect(() => {
    const p = playerRef.current;

    const playSub = p.addListener("playingChange", (payload) => {
      setIsPlaying(payload.isPlaying);
      if (payload.isPlaying) resetControlTimeout();
    });

    const statusSub = p.addListener("statusChange", (payload) => {
      const isNowLoading = payload.status === "loading";
      setIsLoading(isNowLoading);
      if (!isNowLoading && isPlayingRef.current) {
        resetControlTimeout();
      }
    });

    const timeSub = setInterval(() => {
      setCurrentTime(p.currentTime);
      if (p.duration > 0) {
        setDuration(p.duration);
      }
    }, 500);

    return () => {
      playSub.remove();
      statusSub.remove();
      clearInterval(timeSub);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (seekDebounceTimer.current) clearTimeout(seekDebounceTimer.current);
    };
  }, [player, resetControlTimeout]);

  useFocusEffect(
    useCallback(() => {
      try {
        const p = playerRef.current;
        if (p) {
          // This mutation is now safe because we are touching the Ref, not the hook result directly
          p.muted = isMuted;
          p.play();
        }
      } catch {
        // Ignore
      }

      return () => {
        try {
          const p = playerRef.current;
          if (p && p.playing) {
            p.pause();
          }
        } catch {
          console.log("Player released");
        }
      };
    }, [isMuted])
  );

  useEffect(() => {
    resetControlTimeout();
  }, [resetControlTimeout]);

  const animatedHeartStyle = useAnimatedStyle(() => ({
    transform: [{ scale: Math.max(heartScale.value, 0) }],
    opacity: heartScale.value,
  }));

  const animatedControlStyle = useAnimatedStyle(() => ({
    opacity: controlOpacity.value,
  }));

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <View className="flex-1 bg-black">
      <StatusBar style="light" />

      <TouchableOpacity
        className="absolute left-5 z-50 bg-black/50 rounded-full p-2"
        style={{ top: insets.top + 10 }}
        onPress={() => router.back()}
      >
        <Ionicons name="arrow-back" size={28} color="white" />
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={1}
        className="absolute w-full h-full"
        onPress={handleTap}
      >
        <VideoView
          ref={videoViewRef}
          style={{ width: width, height: height }}
          player={player}
          contentFit="contain"
          nativeControls={false}
        />

        {isLoading && (
          <View className="absolute inset-0 justify-center items-center z-10 bg-black/20">
            <ActivityIndicator animating={true} color="white" size="large" />
          </View>
        )}

        <View className="absolute inset-0 justify-center items-center z-10 pointer-events-none">
          <Reanimated.View style={animatedHeartStyle}>
            <Ionicons name="heart" size={100} color="red" />
          </Reanimated.View>
        </View>

        {!isLoading && (
          <Reanimated.View
            className="absolute inset-0 flex-row justify-center items-center gap-10 z-20"
            style={animatedControlStyle}
            pointerEvents="box-none"
          >
            <TouchableOpacity
              onPress={skipBackward}
              className="w-16 h-16 rounded-full bg-black/30 justify-center items-center"
            >
              <Ionicons name="play-back" size={28} color="white" />
              <Text className="text-white text-xs font-bold absolute -bottom-5">
                -10s
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={togglePlayPause}
              className="w-20 h-20 rounded-full bg-black/50 justify-center items-center"
            >
              <Ionicons
                name={isPlaying ? "pause" : "play"}
                size={40}
                color="white"
                style={{ marginLeft: isPlaying ? 0 : 4 }}
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={skipForward}
              className="w-16 h-16 rounded-full bg-black/30 justify-center items-center"
            >
              <Ionicons name="play-forward" size={28} color="white" />
              <Text className="text-white text-xs font-bold absolute -bottom-5">
                +10s
              </Text>
            </TouchableOpacity>
          </Reanimated.View>
        )}
      </TouchableOpacity>

      <View className="absolute right-2 bottom-32 items-center z-20 gap-5">
        <ControlIcon
          icon={isLiked ? "heart" : "heart-outline"}
          label="Like"
          onPress={handleLike}
          color={isLiked ? "#ff4757" : "white"}
        />

        <View className="items-center">
          <TouchableRipple
            onPress={handleSwitchStream}
            className="w-10 h-10 rounded-full bg-white/20 justify-center items-center mb-1"
          >
            <Ionicons name="layers-outline" size={24} color="white" />
          </TouchableRipple>
          <Text className="text-white text-[10px] font-bold shadow-md">
            Switch
          </Text>
        </View>

        <View className="items-center">
          <TouchableRipple
            onPress={toggleMute}
            className="w-10 h-10 rounded-full bg-white/20 justify-center items-center mb-1"
          >
            <Ionicons
              name={isMuted ? "volume-mute" : "volume-high"}
              size={24}
              color="white"
            />
          </TouchableRipple>
          <Text className="text-white text-[10px] font-bold shadow-md">
            {isMuted ? "Unmute" : "Mute"}
          </Text>
        </View>

        <View className="items-center">
          <TouchableRipple
            onPress={toggleFullscreen}
            className="w-10 h-10 rounded-full bg-white/20 justify-center items-center mb-1"
          >
            <Ionicons name="expand" size={24} color="white" />
          </TouchableRipple>
          <Text className="text-white text-[10px] font-bold shadow-md">
            Full
          </Text>
        </View>
      </View>

      <View
        className="absolute bottom-0 left-0 right-0 px-4 z-15 justify-end"
        style={{ paddingBottom: insets.bottom + 40 }}
      >
        <Text
          className="text-white text-base font-bold shadow-sm"
          numberOfLines={1}
        >
          {currentStream.title} • HLS Stream
        </Text>
      </View>

      <Reanimated.View
        className="absolute left-5 right-5 flex-row items-center z-30"
        style={[{ bottom: insets.bottom + 10 }, animatedControlStyle]}
      >
        <Text className="text-white text-xs font-bold tabular-nums shadow-sm">
          {formatTime(currentTime)}
        </Text>

        <View className="flex-1 h-1 bg-white/30 mx-3 rounded-full overflow-hidden">
          <View
            className="h-full bg-red-500 rounded-full"
            style={{ width: `${progressPercent}%` }}
          />
        </View>

        <Text className="text-white text-xs font-bold tabular-nums shadow-sm">
          {formatTime(duration)}
        </Text>
      </Reanimated.View>
    </View>
  );
}

const ControlIcon = ({
  icon,
  label,
  onPress,
  color,
}: {
  icon: any;
  label: string;
  onPress?: () => void;
  color?: string;
}) => (
  <View className="items-center">
    <TouchableOpacity className="mb-1 shadow-sm" onPress={onPress}>
      <Ionicons name={icon} size={28} color={color || "white"} />
    </TouchableOpacity>
    <Text className="text-white text-[10px] font-bold shadow-md">{label}</Text>
  </View>
);
