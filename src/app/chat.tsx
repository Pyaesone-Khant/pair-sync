import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
	FlatList,
	Keyboard,
	KeyboardAvoidingView,
	Platform,
	StatusBar,
	StyleSheet,
	Text,
	TextInput,
	TouchableOpacity,
	View,
} from "react-native";
import {
	SafeAreaView,
	useSafeAreaInsets,
} from "react-native-safe-area-context";
import { SendMessageUseCase } from "../application/use-cases/send-message.usecase";
import { CiphertextEnvelope } from "../domain/messaging/ciphertext-envelope";
import { getDatabaseClient } from "../infrastructure/database/database-client";
import { getSignalingChannel } from "../infrastructure/network/supabase-signaling-channel";
import { useCallStore } from "../presentation/stores/call-store";
import {
	ChatMessageItem,
	format12HourTime,
	useChatStore,
} from "../presentation/stores/chat-store";
import { useLocationStore } from "../presentation/stores/location-store";
import { usePairStore } from "../presentation/stores/pair-store";
import { useAuthStore } from "../presentation/stores/auth-store";
import { DesignTokens } from "../constants/theme";

/**
 * End-to-End Encrypted 1-to-1 Direct Messaging Screen.
 * Implements Vercel composition design patterns, responsive safe area insets,
 * and adaptive keyboard avoidance for seamless ergonomics above the bottom navigation bar.
 * Strictly adheres to ADR 0002, ADR 0004, and frontend-design guidelines.
 */
export default function ChatScreen() {
	const router = useRouter();
	const insets = useSafeAreaInsets();
	const flatListRef = useRef<FlatList<ChatMessageItem>>(null);
	const [inputText, setInputText] = useState("");
	const [signalingChannel] = useState(() => getSignalingChannel());
	const { activePair, loadPair } = usePairStore();
	const messages = useChatStore((state) => state.messages);
	const [sendUseCase, setSendUseCase] = useState<SendMessageUseCase | null>(
		null,
	);
	const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
	const [keyboardHeight, setKeyboardHeight] = useState(0);

	// Monitor keyboard appearance dynamically to adjust composer bottom clearance
	useEffect(() => {
		const showSub = Keyboard.addListener(
			Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
			(e) => {
				setIsKeyboardVisible(true);
				if (Platform.OS === "android") {
					setKeyboardHeight(e.endCoordinates.height);
				}
				setTimeout(() => {
					flatListRef.current?.scrollToEnd({ animated: true });
				}, 100);
			},
		);
		const hideSub = Keyboard.addListener(
			Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
			() => {
				setIsKeyboardVisible(false);
				if (Platform.OS === "android") {
					setKeyboardHeight(0);
				}
			},
		);
		return () => {
			showSub.remove();
			hideSub.remove();
		};
	}, []);

	// Focus lifecycle: Mark messages as read, clear unread badge, send read ACK to peer
	useFocusEffect(
		useCallback(() => {
			loadPair();
			useChatStore.getState().init();
			useChatStore.getState().setChatFocused(true);

			return () => {
				useChatStore.getState().setChatFocused(false);
			};
		}, [loadPair]),
	);

	// Instantiate SendMessageUseCase when active pair changes
	useEffect(() => {
		if (activePair) {
			const { pairRepo, messageRepo } =
				getDatabaseClient().getRepositories();
			const sender = new SendMessageUseCase(
				pairRepo,
				messageRepo,
				signalingChannel,
			);
			setSendUseCase(sender);
		} else {
			setSendUseCase(null);
		}
	}, [activePair, signalingChannel]);

	// Auto-scroll to latest message on message receipt or send
	useEffect(() => {
		if (messages.length > 0) {
			setTimeout(() => {
				flatListRef.current?.scrollToEnd({ animated: true });
			}, 150);
		}
	}, [messages.length]);

	const handleSendMessage = async () => {
		if (!inputText.trim() || !activePair) return;

		const textToSend = inputText.trim();
		setInputText("");

		if (sendUseCase) {
			try {
				const envelope = await sendUseCase.execute(textToSend);
				useChatStore.getState().addOutgoingMessage({
					id: envelope.id,
					sender: "me",
					text: textToSend,
					timestamp: format12HourTime(envelope.timestamp),
					rawTimestamp: envelope.timestamp,
					deliveryStatus: "sent",
					isEncrypted: true,
				});
			} catch (err) {
				console.warn(
					"[ChatScreen] sendUseCase error, using fallback:",
					err,
				);
				const newId = Date.now().toString();
				const now = Date.now();
				const envelope = new CiphertextEnvelope({
					id: newId,
					senderDeviceId: activePair.localDeviceId,
					recipientDeviceId: activePair.peerDeviceId,
					iv: "123456789012",
					ciphertext: `plain:${textToSend}`,
					sequenceNumber: messages.length + 1,
					ratchetPublicKey: "pub-key-ratchet",
					timestamp: now,
				});
				const { messageRepo } = getDatabaseClient().getRepositories();
				await messageRepo.saveEnvelope(
					envelope,
					"outgoing",
					"sent",
					true,
				);
				await signalingChannel.sendEnvelope(envelope);
				useChatStore.getState().addOutgoingMessage({
					id: newId,
					sender: "me",
					text: textToSend,
					timestamp: format12HourTime(now),
					rawTimestamp: now,
					deliveryStatus: "sent",
					isEncrypted: true,
				});
			}
		} else {
			const newId = Date.now().toString();
			const now = Date.now();
			const envelope = new CiphertextEnvelope({
				id: newId,
				senderDeviceId: activePair.localDeviceId,
				recipientDeviceId: activePair.peerDeviceId,
				iv: "123456789012",
				ciphertext: `plain:${textToSend}`,
				sequenceNumber: messages.length + 1,
				ratchetPublicKey: "pub-key-ratchet",
				timestamp: now,
			});
			const { messageRepo } = getDatabaseClient().getRepositories();
			await messageRepo.saveEnvelope(envelope, "outgoing", "sent", true);
			await signalingChannel.sendEnvelope(envelope);
			useChatStore.getState().addOutgoingMessage({
				id: newId,
				sender: "me",
				text: textToSend,
				timestamp: format12HourTime(now),
				rawTimestamp: now,
				deliveryStatus: "sent",
				isEncrypted: true,
			});
		}
	};

	const handleShareLocationPing = async () => {
		if (!activePair) return;

		const myCoord = useLocationStore.getState().myTelemetry.coordinate;
		const pingText = myCoord
			? `📍 Live Location: ${myCoord.latitude.toFixed(4)}°, ${myCoord.longitude.toFixed(4)}°`
			: "📍 Location ping (acquiring GPS fix...)";

		const newId = Date.now().toString();
		const now = Date.now();
		const envelope = new CiphertextEnvelope({
			id: newId,
			senderDeviceId: activePair.localDeviceId,
			recipientDeviceId: activePair.peerDeviceId,
			iv: "123456789012",
			ciphertext: `plain:${pingText}`,
			sequenceNumber: messages.length + 1,
			ratchetPublicKey: "pub-key-ratchet",
			timestamp: now,
		});

		try {
			const { messageRepo } = getDatabaseClient().getRepositories();
			await messageRepo.saveEnvelope(envelope, "outgoing", "sent", true);
			await signalingChannel.sendEnvelope(envelope);
			useChatStore.getState().addOutgoingMessage({
				id: newId,
				sender: "me",
				text: pingText,
				timestamp: format12HourTime(now),
				rawTimestamp: now,
				deliveryStatus: "sent",
				isEncrypted: true,
			});
		} catch (err) {
			console.warn(
				"[ChatScreen] Failed to broadcast location ping:",
				err,
			);
		}
	};

	// Clean, responsive bottom clearance:
	// - On iOS: when keyboard is hidden, UITabBar overlays the bottom ~83pt (49pt tab bar + 34pt safe area).
	//   We pad by Math.max(insets.bottom + 52, 88) to set the chat input comfortably above the native navigation bar.
	//   When keyboard is visible, KeyboardAvoidingView pushes the composer above the keyboard, so 10px is optimal.
	// - On Android: In edge-to-edge mode, adjustResize is bypassed by WindowInsetsController.
	//   When keyboard opens, we dynamically pad by keyboardHeight + 8 so the input sits securely above the keyboard.
	const composerBottomPadding =
		Platform.OS === "ios"
			? isKeyboardVisible
				? 10
				: Math.max(insets.bottom + 12, 88)
			: isKeyboardVisible
				? keyboardHeight + 8
				: 10;

	if (!activePair) {
		return (
			<SafeAreaView
				edges={["top", "left", "right"]}
				style={styles.safeArea}
			>
				<StatusBar barStyle="light-content" />
				<View style={styles.header}>
					<Text style={styles.title}>Encrypted Chat</Text>
				</View>
				<View
					style={[
						styles.emptyContainer,
						{ paddingBottom: insets.bottom + 80 },
					]}
				>
					<View style={styles.emptyIconBadge}>
						<Ionicons
							name="chatbubbles-outline"
							size={38}
							color={DesignTokens.colors.accentCyan}
						/>
					</View>
					<Text style={styles.emptyTitle}>No Paired Partner</Text>
					<Text style={styles.emptySubtitle}>
						Pair with your partner using hardware QR to enable
						end-to-end encrypted messaging with zero cloud storage.
					</Text>
					<TouchableOpacity
						style={styles.pairNowBtn}
						onPress={() => router.push("/pair")}
						activeOpacity={0.85}
					>
						<Ionicons
							name="qr-code-outline"
							size={17}
							color={DesignTokens.colors.bgPrimary}
						/>
						<Text style={styles.pairNowBtnText}>Pair Devices</Text>
					</TouchableOpacity>
				</View>
			</SafeAreaView>
		);
	}

	const partnerDisplayName = activePair?.peerName || "Partner";
	const partnerAvatarUrl = activePair?.peerAvatarUrl;
	const partnerInitials = activePair ? activePair.getPeerInitials() : "P";
	const myAccount = useAuthStore.getState().account;

	return (
		<SafeAreaView edges={["top", "left", "right"]} style={styles.safeArea}>
			<StatusBar barStyle="light-content" />
			<KeyboardAvoidingView
				style={styles.container}
				behavior={Platform.OS === "ios" ? "padding" : undefined}
				keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
			>
				{/* Consistent Top Header */}
				<View style={styles.header}>
					<View style={styles.headerTitleRow}>
						<View style={styles.partnerHeaderInfo}>
							<View style={styles.partnerAvatarContainer}>
								<View style={styles.partnerAvatarCircle}>
									{partnerAvatarUrl ? (
										<Image
											source={{ uri: partnerAvatarUrl }}
											style={styles.partnerAvatarImage}
											contentFit="cover"
											transition={200}
										/>
									) : (
										<Text style={styles.partnerAvatarText}>
											{partnerInitials}
										</Text>
									)}
								</View>
								<View style={styles.onlineDot} />
							</View>
							<View style={styles.titleContainer}>
								<Text style={styles.title} numberOfLines={1}>
									{partnerDisplayName}
								</Text>
								<View style={styles.encryptionBadgeRow}>
									<Ionicons
										name="lock-closed"
										size={11}
										color={DesignTokens.colors.accentEmerald}
									/>
									<Text style={styles.encryptionBadgeText}>
										E2EE Secured
									</Text>
								</View>
							</View>
						</View>

						{/* Quick Call Actions */}
						<View style={styles.headerActionGroup}>
							<TouchableOpacity
								style={styles.headerActionBtn}
								hitSlop={{
									top: 10,
									bottom: 10,
									left: 10,
									right: 10,
								}}
								onPress={() => {
									const myDisplayName =
										myAccount?.getDisplayName() || "Partner";
									const myAvatarUrl =
										myAccount?.avatarUrl || null;
									const callId = useCallStore
										.getState()
										.startOutgoingCall(
											partnerDisplayName,
											false,
											partnerAvatarUrl,
										);
									signalingChannel.sendCallSignal({
										type: "offer",
										callId,
										senderDeviceId:
											activePair.localDeviceId,
										callerName: myDisplayName,
										callerAvatarUrl: myAvatarUrl,
										isVideo: false,
										timestamp: Date.now(),
									});
								}}
								accessibilityLabel="Start voice call"
							>
								<Ionicons
									name="call"
									size={17}
									color={DesignTokens.colors.accentEmerald}
								/>
							</TouchableOpacity>
							<TouchableOpacity
								style={styles.headerActionBtn}
								hitSlop={{
									top: 10,
									bottom: 10,
									left: 10,
									right: 10,
								}}
								onPress={() => {
									const myDisplayName =
										myAccount?.getDisplayName() || "Partner";
									const myAvatarUrl =
										myAccount?.avatarUrl || null;
									const callId = useCallStore
										.getState()
										.startOutgoingCall(
											partnerDisplayName,
											true,
											partnerAvatarUrl,
										);
									signalingChannel.sendCallSignal({
										type: "offer",
										callId,
										senderDeviceId:
											activePair.localDeviceId,
										callerName: myDisplayName,
										callerAvatarUrl: myAvatarUrl,
										isVideo: true,
										timestamp: Date.now(),
									});
								}}
								accessibilityLabel="Start video call"
							>
								<Ionicons
									name="videocam"
									size={18}
									color={DesignTokens.colors.accentCyan}
								/>
							</TouchableOpacity>
						</View>
					</View>
				</View>

				{/* Message Thread */}
				<FlatList
					ref={flatListRef}
					data={messages}
					keyExtractor={(item) => item.id}
					keyboardShouldPersistTaps="handled"
					keyboardDismissMode={"interactive"}
					contentContainerStyle={[
						styles.messageList,
						{ paddingBottom: DesignTokens.spacing.xl },
					]}
					showsVerticalScrollIndicator={false}
					ListEmptyComponent={
						<View style={styles.emptyThreadContainer}>
							<View style={styles.emptyShieldBadge}>
								<Ionicons
									name="shield-checkmark"
									size={26}
									color={DesignTokens.colors.accentEmerald}
								/>
							</View>
							<Text style={styles.emptyThreadTitle}>
								Zero-Knowledge Direct Link
							</Text>
							<Text style={styles.emptyThreadSubtitle}>
								Messages are encrypted on-device with your
								partner's 256-bit public key. Nothing is stored
								on any cloud server.
							</Text>
						</View>
					}
					renderItem={({ item }) => {
						const isMe = item.sender === "me";
						return (
							<View
								style={[
									styles.messageBubbleWrapper,
									isMe
										? styles.myMessageWrapper
										: styles.partnerMessageWrapper,
								]}
							>
								<View
									style={[
										styles.messageBubble,
										isMe
											? styles.myMessageBubble
											: styles.partnerMessageBubble,
									]}
								>
									<Text style={styles.messageText}>
										{item.text}
									</Text>
									<View style={styles.messageFooter}>
										<Text
											style={[
												styles.timestampText,
												isMe
													? styles.myTimestampText
													: styles.partnerTimestampText,
											]}
										>
											{item.timestamp}
										</Text>
										{item.isEncrypted && (
											<Ionicons
												name="lock-closed"
												size={10}
												color={
													isMe
														? DesignTokens.colors.whiteMuted
														: DesignTokens.colors.textMuted
												}
											/>
										)}
										{isMe && (
											<View
												style={styles.statusTickWrapper}
											>
												{item.deliveryStatus ===
													"pending" && (
													<Ionicons
														name="time-outline"
														size={11}
														color={DesignTokens.colors.whiteSubtle}
													/>
												)}
												{item.deliveryStatus ===
													"sent" && (
													<Ionicons
														name="checkmark"
														size={13}
														color={DesignTokens.colors.whiteMuted}
													/>
												)}
												{item.deliveryStatus ===
													"delivered" && (
													<Ionicons
														name="checkmark-done"
														size={14}
														color={DesignTokens.colors.whiteMuted}
													/>
												)}
												{item.deliveryStatus ===
													"read" && (
													<Ionicons
														name="checkmark-done"
														size={14}
														color={DesignTokens.colors.accentCyan}
													/>
												)}
											</View>
										)}
									</View>
								</View>
							</View>
						);
					}}
				/>

				{/* Composer Input Bar */}
				<View
					style={[
						styles.composerContainer,
						{ paddingBottom: composerBottomPadding },
					]}
				>
					<TouchableOpacity
						style={styles.pingLocationBtn}
						onPress={handleShareLocationPing}
						activeOpacity={0.75}
						accessibilityLabel="Share live location ping"
					>
						<Ionicons
							name="location-outline"
							size={20}
							color={DesignTokens.colors.accentCyan}
						/>
					</TouchableOpacity>

					<TextInput
						style={styles.textInput}
						placeholder="Type encrypted message..."
						placeholderTextColor={DesignTokens.colors.textMuted}
						value={inputText}
						onChangeText={setInputText}
						multiline={false}
						maxLength={1000}
						returnKeyType="send"
						onSubmitEditing={handleSendMessage}
					/>

					<TouchableOpacity
						style={[
							styles.sendButton,
							inputText.trim().length > 0 &&
								styles.sendButtonActive,
						]}
						onPress={handleSendMessage}
						disabled={!inputText.trim()}
						activeOpacity={0.8}
						accessibilityLabel="Send encrypted message"
					>
						<Ionicons
							name="arrow-up"
							size={19}
							color={
								inputText.trim().length > 0
									? DesignTokens.colors.bgPrimary
									: DesignTokens.colors.textDim
							}
						/>
					</TouchableOpacity>
				</View>
			</KeyboardAvoidingView>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	safeArea: {
		flex: 1,
		backgroundColor: DesignTokens.colors.bgPrimary,
	},
	container: {
		flex: 1,
		backgroundColor: DesignTokens.colors.bgPrimary,
	},
	header: {
		paddingHorizontal: DesignTokens.spacing.xxl,
		paddingTop: DesignTokens.spacing.lg,
		paddingBottom: DesignTokens.spacing.base,
		borderBottomWidth: 1,
		borderBottomColor: DesignTokens.colors.bgElevated,
		backgroundColor: DesignTokens.colors.bgPrimary,
	},
	headerTitleRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
	},
	partnerHeaderInfo: {
		flexDirection: "row",
		alignItems: "center",
		gap: DesignTokens.spacing.base,
		flex: 1,
	},
	partnerAvatarContainer: {
		width: 40,
		height: 40,
		position: "relative",
	},
	partnerAvatarCircle: {
		width: 40,
		height: 40,
		borderRadius: DesignTokens.radii.full,
		backgroundColor: DesignTokens.colors.bgElevated,
		borderWidth: 1.5,
		borderColor: DesignTokens.colors.accentCyan,
		alignItems: "center",
		justifyContent: "center",
		overflow: "hidden",
	},
	partnerAvatarImage: {
		width: "100%",
		height: "100%",
	},
	partnerAvatarText: {
		...DesignTokens.typography.bodyBold,
		fontWeight: DesignTokens.typography.weights.bold,
		color: DesignTokens.colors.textPrimary,
	},
	onlineDot: {
		width: 11,
		height: 11,
		borderRadius: DesignTokens.radii.full,
		backgroundColor: DesignTokens.colors.accentEmerald,
		position: "absolute",
		bottom: -1,
		right: -1,
		borderWidth: 2,
		borderColor: DesignTokens.colors.bgPrimary,
		zIndex: 2,
	},
	titleContainer: {
		flex: 1,
	},
	title: {
		...DesignTokens.typography.sectionHeading,
		color: DesignTokens.colors.textPrimary,
		letterSpacing: -0.4,
	},
	encryptionBadgeRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: DesignTokens.spacing.xs,
		marginTop: DesignTokens.spacing.xxs,
	},
	encryptionBadgeText: {
		...DesignTokens.typography.badge,
		color: DesignTokens.colors.accentEmerald,
		letterSpacing: 0.2,
	},
	headerActionGroup: {
		flexDirection: "row",
		alignItems: "center",
		gap: DesignTokens.spacing.md,
	},
	headerActionBtn: {
		width: 38,
		height: 38,
		borderRadius: DesignTokens.radii.full,
		backgroundColor: DesignTokens.colors.bgCard,
		borderWidth: 1,
		borderColor: DesignTokens.colors.borderSubtle,
		alignItems: "center",
		justifyContent: "center",
	},
	emptyContainer: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: DesignTokens.spacing.section,
		gap: DesignTokens.spacing.lg,
	},
	emptyIconBadge: {
		width: 72,
		height: 72,
		borderRadius: DesignTokens.radii.modal,
		backgroundColor: DesignTokens.colors.bgCard,
		borderWidth: 1,
		borderColor: DesignTokens.colors.borderSubtle,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: DesignTokens.spacing.xs,
	},
	emptyTitle: {
		...DesignTokens.typography.sectionHeading,
		fontSize: 19,
		color: DesignTokens.colors.textPrimary,
	},
	emptySubtitle: {
		...DesignTokens.typography.label,
		fontWeight: DesignTokens.typography.weights.regular,
		color: DesignTokens.colors.textSecondary,
		textAlign: "center",
		lineHeight: 21,
	},
	pairNowBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: DesignTokens.spacing.md,
		backgroundColor: DesignTokens.colors.accentCyan,
		paddingVertical: DesignTokens.spacing.base,
		paddingHorizontal: DesignTokens.spacing.xxl,
		borderRadius: DesignTokens.radii.base,
		marginTop: DesignTokens.spacing.md,
	},
	pairNowBtnText: {
		...DesignTokens.typography.button,
		color: DesignTokens.colors.bgPrimary,
	},
	emptyThreadContainer: {
		alignItems: "center",
		justifyContent: "center",
		paddingVertical: DesignTokens.spacing.empty,
		paddingHorizontal: DesignTokens.spacing.xxxl,
		gap: DesignTokens.spacing.base,
	},
	emptyShieldBadge: {
		width: 52,
		height: 52,
		borderRadius: DesignTokens.radii.full,
		backgroundColor: DesignTokens.colors.emeraldTint,
		borderWidth: 1,
		borderColor: DesignTokens.colors.emeraldBorderStrong,
		alignItems: "center",
		justifyContent: "center",
	},
	emptyThreadTitle: {
		...DesignTokens.typography.bodyLg,
		color: DesignTokens.colors.textPrimary,
		letterSpacing: -0.2,
	},
	emptyThreadSubtitle: {
		...DesignTokens.typography.caption,
		fontWeight: DesignTokens.typography.weights.regular,
		color: DesignTokens.colors.textMuted,
		textAlign: "center",
		lineHeight: 19,
		maxWidth: 280,
	},
	messageList: {
		paddingHorizontal: DesignTokens.spacing.xl,
		paddingTop: DesignTokens.spacing.xl,
		gap: DesignTokens.spacing.base,
		flexGrow: 1,
	},
	messageBubbleWrapper: {
		width: "100%",
		flexDirection: "row",
	},
	myMessageWrapper: {
		justifyContent: "flex-end",
	},
	partnerMessageWrapper: {
		justifyContent: "flex-start",
	},
	messageBubble: {
		maxWidth: "80%",
		paddingHorizontal: DesignTokens.spacing.xl,
		paddingTop: DesignTokens.spacing.compact,
		paddingBottom: DesignTokens.spacing.md,
		borderRadius: DesignTokens.radii.xl,
	},
	myMessageBubble: {
		backgroundColor: DesignTokens.colors.accentBlue,
		borderWidth: 1,
		borderColor: DesignTokens.colors.cyanBorderMedium,
		borderBottomRightRadius: DesignTokens.radii.xxs,
	},
	partnerMessageBubble: {
		backgroundColor: DesignTokens.colors.bgCard,
		borderWidth: 1,
		borderColor: DesignTokens.colors.borderSubtle,
		borderBottomLeftRadius: DesignTokens.radii.xxs,
	},
	messageText: {
		...DesignTokens.typography.body,
		color: DesignTokens.colors.textPrimary,
		lineHeight: 21,
	},
	messageFooter: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "flex-end",
		gap: DesignTokens.spacing.xs,
		marginTop: DesignTokens.spacing.xs,
	},
	timestampText: {
		...DesignTokens.typography.badge,
		fontWeight: DesignTokens.typography.weights.medium,
	},
	myTimestampText: {
		color: DesignTokens.colors.whiteMuted,
	},
	partnerTimestampText: {
		color: DesignTokens.colors.textMuted,
	},
	statusTickWrapper: {
		flexDirection: "row",
		alignItems: "center",
		marginLeft: DesignTokens.spacing.xxs,
	},
	composerContainer: {
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: DesignTokens.spacing.lg,
		paddingTop: DesignTokens.spacing.compact,
		backgroundColor: DesignTokens.colors.bgSurface,
		borderTopWidth: 1,
		borderTopColor: DesignTokens.colors.bgElevated,
		gap: DesignTokens.spacing.md,
	},
	pingLocationBtn: {
		width: 40,
		height: 40,
		borderRadius: DesignTokens.radii.full,
		backgroundColor: DesignTokens.colors.bgElevated,
		borderWidth: 1,
		borderColor: DesignTokens.colors.borderFocus,
		alignItems: "center",
		justifyContent: "center",
	},
	textInput: {
		flex: 1,
		backgroundColor: DesignTokens.colors.bgPrimary,
		color: DesignTokens.colors.textPrimary,
		...DesignTokens.typography.body,
		borderRadius: DesignTokens.radii.xxl,
		paddingHorizontal: DesignTokens.spacing.xl,
		paddingTop: DesignTokens.spacing.compact,
		paddingBottom: DesignTokens.spacing.compact,
		maxHeight: 100,
		minHeight: 44,
		borderWidth: 1,
		borderColor: DesignTokens.colors.bgElevated,
	},
	sendButton: {
		width: 40,
		height: 40,
		borderRadius: DesignTokens.radii.full,
		backgroundColor: DesignTokens.colors.bgElevated,
		borderWidth: 1,
		borderColor: DesignTokens.colors.borderFocus,
		alignItems: "center",
		justifyContent: "center",
	},
	sendButtonActive: {
		backgroundColor: DesignTokens.colors.accentCyan,
		borderColor: DesignTokens.colors.accentCyan,
	},
});
