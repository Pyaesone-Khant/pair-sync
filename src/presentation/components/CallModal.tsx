import React, { useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { RTCView } from 'react-native-webrtc';
import { Image } from 'expo-image';
import { useCallStore } from '@/presentation/stores/call-store';
import { usePairStore } from '@/presentation/stores/pair-store';
import { useWebRTCCall } from '@/presentation/hooks/useWebRTCCall';
import { getSoundService } from '@/infrastructure/audio/sound-service';
import { DesignTokens } from '@/constants/theme';

export interface CallModalProps {
  onHangupSignal?: (callId: string) => void;
  onAnswerSignal?: (callId: string) => void;
}

/**
 * End-to-End Encrypted WebRTC In-Call HUD Modal.
 * Supports private voice calls and high-fidelity P2P video streaming using native RTCView,
 * Picture-in-Picture (PiP) local camera preview, remote partner video feed,
 * camera flip, mic/video toggles, and duration timers.
 * Strictly adheres to ADR 0005, frontend-design, and Vercel design principles.
 */
export const CallModal: React.FC<CallModalProps> = ({
  onHangupSignal,
  onAnswerSignal,
}) => {
  const insets = useSafeAreaInsets();
  const localDeviceId = usePairStore((state) => state.activePair?.localDeviceId ?? 'local-device');

  const {
    status,
    callId,
    partnerName,
    partnerAvatarUrl,
    isVideo,
    isCaller,
    incomingSdp,
    durationSeconds,
    isSpeakerOn,
    acceptCall,
    declineCall,
    endCall,
    toggleSpeaker,
    incrementDuration,
    reset,
  } = useCallStore();

  const {
    localStream,
    remoteStream,
    isFrontCamera,
    isAudioMuted,
    isVideoMuted,
    isPartnerVideoMuted,
    switchCamera,
    toggleAudio,
    toggleVideo,
    hangupCall,
  } = useWebRTCCall({
    callId,
    status,
    isVideo,
    isCaller,
    localDeviceId,
    incomingSdp,
    onEndCall: () => {
      endCall();
    },
  });

  // Call duration timer
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (status === 'connected') {
      interval = setInterval(() => {
        incrementDuration();
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [status, incrementDuration]);

  // Auto-teardown modal on call ended
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | null = null;
    if (status === 'ended') {
      timeout = setTimeout(() => {
        reset();
      }, 1200);
    }
    return () => {
      if (timeout) clearTimeout(timeout);
    };
  }, [status, reset]);

  const formatDuration = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleEndOrDecline = () => {
    getSoundService().stopIncomingRingtone();
    hangupCall();
    if (callId && onHangupSignal) {
      onHangupSignal(callId);
    }
    if (status === 'incoming_ringing') {
      declineCall();
    } else {
      endCall();
    }
  };

  const handleAnswer = () => {
    getSoundService().stopIncomingRingtone();
    acceptCall();
    if (callId && onAnswerSignal) {
      onAnswerSignal(callId);
    }
  };

  return (
    <Modal
      visible={status !== 'idle'}
      animationType="slide"
      transparent={false}
      onRequestClose={handleEndOrDecline}>
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />

        {/* Top Header Floating Security Badge */}
        <View style={styles.topHeader}>
          <View style={styles.secureBadge}>
            <Ionicons name="lock-closed" size={13} color={DesignTokens.colors.accentEmerald} />
            <Text style={styles.secureBadgeText}>
              {isVideo ? 'E2EE Video Call' : 'E2EE Voice Call'}
            </Text>
          </View>
        </View>

        {/* Video Mode Body */}
        {isVideo ? (
          <View style={styles.videoBodyContainer}>
            {/* Main Remote Partner Video Viewport */}
            <View style={styles.videoStreamContainer}>
              {remoteStream && !isPartnerVideoMuted ? (
                <RTCView
                  streamURL={remoteStream.toURL()}
                  style={StyleSheet.absoluteFill}
                  objectFit="cover"
                  zOrder={0}
                  mirror={false}
                />
              ) : remoteStream && isPartnerVideoMuted ? (
                <View style={styles.videoStreamBackground}>
                  <View style={styles.remotePartnerCard}>
                    <View style={styles.remoteAvatarCircle}>
                      {partnerAvatarUrl ? (
                        <Image
                          source={{ uri: partnerAvatarUrl }}
                          style={styles.remoteAvatarImage}
                          contentFit="cover"
                          transition={200}
                        />
                      ) : (
                        <Text style={styles.remoteAvatarText}>
                          {partnerName.charAt(0).toUpperCase()}
                        </Text>
                      )}
                    </View>
                    <Text style={styles.remotePartnerName}>{partnerName}</Text>

                    <View style={styles.camMutedBadge}>
                      <Ionicons name="videocam-off" size={14} color={DesignTokens.colors.accentAmber} />
                      <Text style={styles.camMutedText}>Partner turned off camera</Text>
                    </View>

                    <Text style={styles.streamSpecsText}>
                      Audio remains live & E2EE encrypted
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={styles.videoStreamBackground}>
                  <View style={styles.remotePartnerCard}>
                    <View style={styles.remoteAvatarCircle}>
                      {partnerAvatarUrl ? (
                        <Image
                          source={{ uri: partnerAvatarUrl }}
                          style={styles.remoteAvatarImage}
                          contentFit="cover"
                          transition={200}
                        />
                      ) : (
                        <Text style={styles.remoteAvatarText}>
                          {partnerName.charAt(0).toUpperCase()}
                        </Text>
                      )}
                    </View>
                    <Text style={styles.remotePartnerName}>{partnerName}</Text>

                    <View style={styles.hdStreamBadge}>
                      <ActivityIndicator size="small" color={DesignTokens.colors.accentCyan} style={{ marginRight: DesignTokens.spacing.sm }} />
                      <Text style={styles.hdStreamText}>
                        {status === 'connected' ? 'Connecting video stream...' : 'Calling partner...'}
                      </Text>
                    </View>

                    <Text style={styles.streamSpecsText}>
                      {status === 'connected'
                        ? 'Negotiating WebRTC P2P link'
                        : 'Encrypted via DTLS-SRTP'}
                    </Text>
                  </View>
                </View>
              )}

              {/* Status Duration Indicator on Video View */}
              <View style={styles.videoDurationPill}>
                {status === 'outgoing_ringing' && (
                  <>
                    <Ionicons name="radio" size={13} color={DesignTokens.colors.accentCyan} />
                    <Text style={styles.videoDurationText}>Calling partner...</Text>
                  </>
                )}
                {status === 'incoming_ringing' && (
                  <>
                    <Ionicons name="videocam" size={13} color={DesignTokens.colors.accentEmerald} />
                    <Text style={styles.videoDurationText}>Incoming Video Call</Text>
                  </>
                )}
                {status === 'connected' && (
                  <>
                    <View style={styles.connectedDot} />
                    <Text style={styles.videoDurationTextTimer}>
                      {formatDuration(durationSeconds)}
                    </Text>
                  </>
                )}
                {status === 'ended' && (
                  <Text style={styles.statusPillEnded}>Call Disconnected</Text>
                )}
              </View>

              {/* Floating Local PiP Camera Self-View */}
              <View style={styles.pipContainer}>
                {localStream && !isVideoMuted ? (
                  <>
                    <RTCView
                      streamURL={localStream.toURL()}
                      style={StyleSheet.absoluteFill}
                      objectFit="cover"
                      zOrder={1}
                      mirror={isFrontCamera}
                    />
                    <View style={styles.pipOverlayHeader}>
                      <View style={styles.pipDot} />
                      <Text style={styles.pipText}>You</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.pipFlipBtn}
                      onPress={switchCamera}
                      activeOpacity={0.8}
                      accessibilityLabel="Flip selfie camera">
                      <Ionicons name="camera-reverse-outline" size={14} color={DesignTokens.colors.white} />
                    </TouchableOpacity>
                  </>
                ) : (
                  <View style={styles.pipCameraOff}>
                    <Ionicons
                      name="videocam-off"
                      size={22}
                      color={DesignTokens.colors.textMuted}
                    />
                    <Text style={styles.pipCameraOffText}>
                      Cam Off
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        ) : (
          /* Audio Mode Body */
          <View style={styles.centerSection}>
            <View style={styles.avatarGlowContainer}>
              <View style={styles.avatarOuterRing} />
              <View style={styles.avatarCircle}>
                {partnerAvatarUrl ? (
                  <Image
                    source={{ uri: partnerAvatarUrl }}
                    style={styles.audioAvatarImage}
                    contentFit="cover"
                    transition={200}
                  />
                ) : (
                  <Text style={styles.avatarInitial}>
                    {partnerName.charAt(0).toUpperCase()}
                  </Text>
                )}
              </View>
            </View>

            <Text style={styles.partnerTitle}>{partnerName}</Text>

            <View style={styles.statusPill}>
              {status === 'outgoing_ringing' && (
                <>
                  <Ionicons name="radio" size={14} color={DesignTokens.colors.accentCyan} />
                  <Text style={styles.statusPillText}>Calling peer directly...</Text>
                </>
              )}
              {status === 'incoming_ringing' && (
                <>
                  <Ionicons name="call" size={14} color={DesignTokens.colors.accentEmerald} />
                  <Text style={styles.statusPillText}>Incoming Audio Call</Text>
                </>
              )}
              {status === 'connected' && (
                <>
                  <View style={styles.connectedDot} />
                  <Text style={styles.statusPillTextTimer}>
                    {formatDuration(durationSeconds)}
                  </Text>
                </>
              )}
              {status === 'ended' && (
                <Text style={styles.statusPillEnded}>Call Disconnected</Text>
              )}
            </View>
          </View>
        )}

        {/* Bottom Call Controls */}
        <View style={[styles.bottomControls, { paddingBottom: Math.max(insets.bottom + DesignTokens.spacing.xl, 28) }]}>
          {status === 'incoming_ringing' ? (
            <View style={styles.ringingActionsRow}>
              <TouchableOpacity
                style={[styles.actionCircleBtn, styles.declineBtn]}
                onPress={handleEndOrDecline}
                activeOpacity={0.8}
                accessibilityLabel="Decline Call">
                <Ionicons name="close" size={32} color={DesignTokens.colors.white} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionCircleBtn, styles.acceptBtn]}
                onPress={handleAnswer}
                activeOpacity={0.8}
                accessibilityLabel="Accept Call">
                <Ionicons name="call" size={30} color={DesignTokens.colors.white} />
              </TouchableOpacity>
            </View>
          ) : isVideo ? (
            /* Controls for Video Call */
            <View style={styles.inCallControlsRow}>
              {/* Flip Camera */}
              <TouchableOpacity
                style={styles.controlRoundBtn}
                onPress={switchCamera}
                activeOpacity={0.7}
                disabled={status === 'ended' || isVideoMuted}
                accessibilityLabel="Flip Camera">
                <Ionicons name="camera-reverse-outline" size={22} color={DesignTokens.colors.textPrimary} />
                <Text style={styles.controlBtnLabel}>Flip</Text>
              </TouchableOpacity>

              {/* Video On / Off Toggle */}
              <TouchableOpacity
                style={[
                  styles.controlRoundBtn,
                  isVideoMuted && styles.controlRoundBtnActive,
                ]}
                onPress={toggleVideo}
                activeOpacity={0.7}
                disabled={status === 'ended'}
                accessibilityLabel="Toggle Camera Video">
                <Ionicons
                  name={isVideoMuted ? 'videocam-off' : 'videocam'}
                  size={22}
                  color={isVideoMuted ? DesignTokens.colors.accentDanger : DesignTokens.colors.accentCyan}
                />
                <Text style={styles.controlBtnLabel}>
                  {isVideoMuted ? 'Video Off' : 'Video On'}
                </Text>
              </TouchableOpacity>

              {/* End Call Button */}
              <TouchableOpacity
                style={[styles.actionCircleBtn, styles.hangupBtn]}
                onPress={handleEndOrDecline}
                activeOpacity={0.8}
                disabled={status === 'ended'}
                accessibilityLabel="End Call">
                <Ionicons
                  name="call"
                  size={28}
                  color={DesignTokens.colors.white}
                  style={{ transform: [{ rotate: '135deg' }] }}
                />
              </TouchableOpacity>

              {/* Mic Mute */}
              <TouchableOpacity
                style={[
                  styles.controlRoundBtn,
                  isAudioMuted && styles.controlRoundBtnActive,
                ]}
                onPress={toggleAudio}
                activeOpacity={0.7}
                disabled={status === 'ended'}
                accessibilityLabel="Mute Microphone">
                <Ionicons
                  name={isAudioMuted ? 'mic-off' : 'mic'}
                  size={22}
                  color={isAudioMuted ? DesignTokens.colors.accentDanger : DesignTokens.colors.textPrimary}
                />
                <Text style={styles.controlBtnLabel}>
                  {isAudioMuted ? 'Muted' : 'Mic'}
                </Text>
              </TouchableOpacity>

              {/* Speaker Toggle */}
              <TouchableOpacity
                style={[
                  styles.controlRoundBtn,
                  isSpeakerOn && styles.controlRoundBtnActive,
                ]}
                onPress={toggleSpeaker}
                activeOpacity={0.7}
                disabled={status === 'ended'}
                accessibilityLabel="Toggle Speaker">
                <Ionicons
                  name={isSpeakerOn ? 'volume-high' : 'volume-medium-outline'}
                  size={22}
                  color={isSpeakerOn ? DesignTokens.colors.accentCyan : DesignTokens.colors.textPrimary}
                />
                <Text style={styles.controlBtnLabel}>Speaker</Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* Controls for Voice Call */
            <View style={styles.inCallControlsRow}>
              {/* Mute Button */}
              <TouchableOpacity
                style={[
                  styles.controlRoundBtn,
                  isAudioMuted && styles.controlRoundBtnActive,
                ]}
                onPress={toggleAudio}
                activeOpacity={0.7}
                disabled={status === 'ended'}
                accessibilityLabel="Mute Microphone">
                <Ionicons
                  name={isAudioMuted ? 'mic-off' : 'mic'}
                  size={24}
                  color={isAudioMuted ? DesignTokens.colors.accentDanger : DesignTokens.colors.textPrimary}
                />
                <Text style={styles.controlBtnLabel}>
                  {isAudioMuted ? 'Muted' : 'Mute'}
                </Text>
              </TouchableOpacity>

              {/* End Call Button */}
              <TouchableOpacity
                style={[styles.actionCircleBtn, styles.hangupBtn]}
                onPress={handleEndOrDecline}
                activeOpacity={0.8}
                disabled={status === 'ended'}
                accessibilityLabel="End Call">
                <Ionicons
                  name="call"
                  size={28}
                  color={DesignTokens.colors.white}
                  style={{ transform: [{ rotate: '135deg' }] }}
                />
              </TouchableOpacity>

              {/* Speaker Button */}
              <TouchableOpacity
                style={[
                  styles.controlRoundBtn,
                  isSpeakerOn && styles.controlRoundBtnActive,
                ]}
                onPress={toggleSpeaker}
                activeOpacity={0.7}
                disabled={status === 'ended'}
                accessibilityLabel="Toggle Speaker">
                <Ionicons
                  name={isSpeakerOn ? 'volume-high' : 'volume-medium-outline'}
                  size={24}
                  color={isSpeakerOn ? DesignTokens.colors.accentCyan : DesignTokens.colors.textPrimary}
                />
                <Text style={styles.controlBtnLabel}>Speaker</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgPrimary,
    justifyContent: 'space-between',
    paddingHorizontal: DesignTokens.spacing.xxl,
    paddingVertical: DesignTokens.spacing.base,
  },
  topHeader: {
    alignItems: 'center',
    paddingTop: DesignTokens.spacing.base,
    zIndex: 10,
  },
  secureBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: DesignTokens.colors.emeraldTint,
    paddingVertical: DesignTokens.spacing.sm,
    paddingHorizontal: DesignTokens.spacing.base,
    borderRadius: DesignTokens.radii.full,
    borderWidth: 1,
    borderColor: DesignTokens.colors.emeraldBorder,
    gap: DesignTokens.spacing.sm,
  },
  secureBadgeText: {
    ...DesignTokens.typography.metaBold,
    color: DesignTokens.colors.accentEmerald,
    letterSpacing: -0.2,
  },
  videoBodyContainer: {
    flex: 1,
    marginVertical: DesignTokens.spacing.lg,
    borderRadius: DesignTokens.radii.modal,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: DesignTokens.colors.bgElevated,
    position: 'relative',
    backgroundColor: DesignTokens.colors.bgOverlaySolid,
  },
  videoStreamContainer: {
    flex: 1,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoStreamBackground: {
    ...StyleSheet.absoluteFill,
    backgroundColor: DesignTokens.colors.bgPrimary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  remotePartnerCard: {
    alignItems: 'center',
    gap: DesignTokens.spacing.compact,
  },
  remoteAvatarCircle: {
    width: 96,
    height: 96,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.accentCrimson,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: DesignTokens.colors.accentCrimson,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
    overflow: 'hidden',
  },
  remoteAvatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: DesignTokens.radii.full,
  },
  remoteAvatarText: {
    fontSize: 40,
    fontWeight: DesignTokens.typography.weights.bold,
    color: DesignTokens.colors.white,
  },
  remotePartnerName: {
    ...DesignTokens.typography.screenTitle,
    color: DesignTokens.colors.textPrimary,
    letterSpacing: -0.3,
  },
  hdStreamBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.sm,
    backgroundColor: DesignTokens.colors.emeraldTintMedium,
    paddingHorizontal: DesignTokens.spacing.compact,
    paddingVertical: DesignTokens.spacing.xs,
    borderRadius: DesignTokens.radii.base,
    borderWidth: 1,
    borderColor: DesignTokens.colors.emeraldBorderStrong,
  },
  hdLiveDot: {
    width: 6,
    height: 6,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.accentEmerald,
  },
  hdStreamText: {
    ...DesignTokens.typography.badge,
    color: DesignTokens.colors.accentEmerald,
  },
  camMutedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.sm,
    backgroundColor: DesignTokens.colors.amberTint,
    paddingHorizontal: DesignTokens.spacing.base,
    paddingVertical: 5,
    borderRadius: DesignTokens.radii.lg,
    borderWidth: 1,
    borderColor: DesignTokens.colors.amberBorder,
  },
  camMutedText: {
    ...DesignTokens.typography.metaBold,
    color: DesignTokens.colors.accentAmber,
  },
  streamSpecsText: {
    ...DesignTokens.typography.meta,
    color: DesignTokens.colors.textMuted,
  },
  videoDurationPill: {
    position: 'absolute',
    top: DesignTokens.spacing.xl,
    left: DesignTokens.spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: DesignTokens.colors.overlayVideoPill,
    paddingHorizontal: DesignTokens.spacing.base,
    paddingVertical: DesignTokens.spacing.sm,
    borderRadius: DesignTokens.radii.card,
    borderWidth: 1,
    borderColor: DesignTokens.colors.whiteBorder,
    gap: DesignTokens.spacing.sm,
  },
  videoDurationText: {
    ...DesignTokens.typography.meta,
    color: DesignTokens.colors.textSecondary,
  },
  videoDurationTextTimer: {
    ...DesignTokens.typography.button,
    color: DesignTokens.colors.accentCyan,
    fontVariant: ['tabular-nums'],
  },
  pipContainer: {
    position: 'absolute',
    top: DesignTokens.spacing.xl,
    right: DesignTokens.spacing.xl,
    width: 112,
    height: 156,
    borderRadius: DesignTokens.radii.card,
    overflow: 'hidden',
    backgroundColor: DesignTokens.colors.bgElevated,
    borderWidth: 1.5,
    borderColor: DesignTokens.colors.cyanBorderStrong,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  pipOverlayHeader: {
    position: 'absolute',
    top: DesignTokens.spacing.sm,
    left: DesignTokens.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
    backgroundColor: DesignTokens.colors.scrimLight,
    paddingHorizontal: DesignTokens.spacing.sm,
    paddingVertical: DesignTokens.spacing.xxs,
    borderRadius: DesignTokens.radii.sm,
    zIndex: 10,
  },
  pipDot: {
    width: 5,
    height: 5,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.accentEmerald,
  },
  pipText: {
    ...DesignTokens.typography.micro,
    color: DesignTokens.colors.textPrimary,
  },
  pipFlipBtn: {
    position: 'absolute',
    bottom: DesignTokens.spacing.sm,
    right: DesignTokens.spacing.sm,
    width: 26,
    height: 26,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.scrimDark,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  pipCameraOff: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: DesignTokens.colors.bgCard,
    gap: DesignTokens.spacing.xs,
    padding: DesignTokens.spacing.md,
  },
  pipCameraOffText: {
    ...DesignTokens.typography.badge,
    fontWeight: DesignTokens.typography.weights.medium,
    color: DesignTokens.colors.textSecondary,
  },
  centerSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: DesignTokens.spacing.section,
  },
  avatarGlowContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: DesignTokens.spacing.xxxl,
  },
  avatarOuterRing: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.cyanTintSubtle,
    borderWidth: 1.5,
    borderColor: DesignTokens.colors.cyanBorderSoft,
  },
  avatarCircle: {
    width: 104,
    height: 104,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.accentCrimson,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: DesignTokens.colors.accentCrimson,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
    overflow: 'hidden',
  },
  audioAvatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: DesignTokens.radii.full,
  },
  avatarInitial: {
    fontSize: 42,
    fontWeight: DesignTokens.typography.weights.bold,
    color: DesignTokens.colors.white,
  },
  partnerTitle: {
    ...DesignTokens.typography.displayTitle,
    color: DesignTokens.colors.textPrimary,
    marginBottom: DesignTokens.spacing.base,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: DesignTokens.colors.bgCard,
    paddingVertical: DesignTokens.spacing.md,
    paddingHorizontal: DesignTokens.spacing.xl,
    borderRadius: DesignTokens.radii.full,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    gap: DesignTokens.spacing.md,
  },
  statusPillText: {
    ...DesignTokens.typography.label,
    fontWeight: DesignTokens.typography.weights.medium,
    color: DesignTokens.colors.textSecondary,
  },
  statusPillTextTimer: {
    ...DesignTokens.typography.bodyLg,
    fontWeight: DesignTokens.typography.weights.bold,
    color: DesignTokens.colors.accentCyan,
    fontVariant: ['tabular-nums'],
  },
  statusPillEnded: {
    ...DesignTokens.typography.label,
    color: DesignTokens.colors.accentRose,
  },
  connectedDot: {
    width: 8,
    height: 8,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.accentEmerald,
  },
  bottomControls: {
    paddingTop: DesignTokens.spacing.md,
    alignItems: 'center',
  },
  ringingActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    paddingHorizontal: DesignTokens.spacing.section,
  },
  inCallControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: DesignTokens.spacing.sm,
  },
  actionCircleBtn: {
    width: 66,
    height: 66,
    borderRadius: DesignTokens.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 6,
  },
  acceptBtn: {
    backgroundColor: DesignTokens.colors.accentEmerald,
    shadowColor: DesignTokens.colors.accentEmerald,
  },
  declineBtn: {
    backgroundColor: DesignTokens.colors.accentDanger,
    shadowColor: DesignTokens.colors.accentDanger,
  },
  hangupBtn: {
    backgroundColor: DesignTokens.colors.accentDanger,
    shadowColor: DesignTokens.colors.accentDanger,
  },
  controlRoundBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 58,
    height: 58,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.bgCard,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
  },
  controlRoundBtnActive: {
    backgroundColor: DesignTokens.colors.bgElevated,
    borderColor: DesignTokens.colors.accentCyan,
  },
  controlBtnLabel: {
    ...DesignTokens.typography.micro,
    fontWeight: DesignTokens.typography.weights.medium,
    color: DesignTokens.colors.textSecondary,
    marginTop: 3,
  },
});
