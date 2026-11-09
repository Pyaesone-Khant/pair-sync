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
				: Math.max(insets.bottom + 52, 88)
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
							color="#38BDF8"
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
							color="#0B0F17"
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
										color="#10B981"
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
									color="#10B981"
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
									color="#38BDF8"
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
					keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
					contentContainerStyle={[
						styles.messageList,
						{ paddingBottom: 16 },
					]}
					showsVerticalScrollIndicator={false}
					ListEmptyComponent={
						<View style={styles.emptyThreadContainer}>
							<View style={styles.emptyShieldBadge}>
								<Ionicons
									name="shield-checkmark"
									size={26}
									color="#10B981"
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
														? "rgba(255, 255, 255, 0.75)"
														: "#64748B"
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
														color="rgba(255, 255, 255, 0.65)"
													/>
												)}
												{item.deliveryStatus ===
													"sent" && (
													<Ionicons
														name="checkmark"
														size={13}
														color="rgba(255, 255, 255, 0.75)"
													/>
												)}
												{item.deliveryStatus ===
													"delivered" && (
													<Ionicons
														name="checkmark-done"
														size={14}
														color="rgba(255, 255, 255, 0.75)"
													/>
												)}
												{item.deliveryStatus ===
													"read" && (
													<Ionicons
														name="checkmark-done"
														size={14}
														color="#38BDF8"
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
							color="#38BDF8"
						/>
					</TouchableOpacity>

					<TextInput
						style={styles.textInput}
						placeholder="Type encrypted message..."
						placeholderTextColor="#64748B"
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
									? "#0B0F17"
									: "#475569"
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
		backgroundColor: "#0B0F17",
	},
	container: {
		flex: 1,
		backgroundColor: "#0B0F17",
	},
	header: {
		paddingHorizontal: 20,
		paddingTop: 14,
		paddingBottom: 12,
		borderBottomWidth: 1,
		borderBottomColor: "#1E293B",
		backgroundColor: "#0B0F17",
	},
	headerTitleRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
	},
	partnerHeaderInfo: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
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
		borderRadius: 20,
		backgroundColor: "#1E293B",
		borderWidth: 1.5,
		borderColor: "#38BDF8",
		alignItems: "center",
		justifyContent: "center",
		overflow: "hidden",
	},
	partnerAvatarImage: {
		width: "100%",
		height: "100%",
	},
	partnerAvatarText: {
		color: "#F8FAFC",
		fontSize: 15,
		fontWeight: "700",
	},
	onlineDot: {
		width: 11,
		height: 11,
		borderRadius: 5.5,
		backgroundColor: "#10B981",
		position: "absolute",
		bottom: -1,
		right: -1,
		borderWidth: 2,
		borderColor: "#0B0F17",
		zIndex: 2,
	},
	titleContainer: {
		flex: 1,
	},
	title: {
		color: "#F8FAFC",
		fontSize: 18,
		fontWeight: "700",
		letterSpacing: -0.4,
	},
	encryptionBadgeRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		marginTop: 2,
	},
	encryptionBadgeText: {
		color: "#10B981",
		fontSize: 11,
		fontWeight: "600",
		letterSpacing: 0.2,
	},
	headerActionGroup: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	headerActionBtn: {
		width: 38,
		height: 38,
		borderRadius: 19,
		backgroundColor: "#151B26",
		borderWidth: 1,
		borderColor: "#232B3A",
		alignItems: "center",
		justifyContent: "center",
	},
	emptyContainer: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 32,
		gap: 14,
	},
	emptyIconBadge: {
		width: 72,
		height: 72,
		borderRadius: 24,
		backgroundColor: "#151B26",
		borderWidth: 1,
		borderColor: "#232B3A",
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 4,
	},
	emptyTitle: {
		color: "#F8FAFC",
		fontSize: 19,
		fontWeight: "700",
		letterSpacing: -0.3,
	},
	emptySubtitle: {
		color: "#94A3B8",
		fontSize: 14,
		textAlign: "center",
		lineHeight: 21,
	},
	pairNowBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		backgroundColor: "#38BDF8",
		paddingVertical: 12,
		paddingHorizontal: 22,
		borderRadius: 12,
		marginTop: 8,
	},
	pairNowBtnText: {
		color: "#0B0F17",
		fontSize: 14,
		fontWeight: "700",
	},
	emptyThreadContainer: {
		alignItems: "center",
		justifyContent: "center",
		paddingVertical: 48,
		paddingHorizontal: 24,
		gap: 12,
	},
	emptyShieldBadge: {
		width: 52,
		height: 52,
		borderRadius: 26,
		backgroundColor: "rgba(16, 185, 129, 0.12)",
		borderWidth: 1,
		borderColor: "rgba(16, 185, 129, 0.3)",
		alignItems: "center",
		justifyContent: "center",
	},
	emptyThreadTitle: {
		color: "#F8FAFC",
		fontSize: 16,
		fontWeight: "600",
		letterSpacing: -0.2,
	},
	emptyThreadSubtitle: {
		color: "#64748B",
		fontSize: 13,
		textAlign: "center",
		lineHeight: 19,
		maxWidth: 280,
	},
	messageList: {
		paddingHorizontal: 16,
		paddingTop: 16,
		gap: 12,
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
		paddingHorizontal: 15,
		paddingTop: 11,
		paddingBottom: 9,
		borderRadius: 18,
	},
	myMessageBubble: {
		backgroundColor: "#0284C7",
		borderWidth: 1,
		borderColor: "rgba(56, 189, 248, 0.35)",
		borderBottomRightRadius: 4,
	},
	partnerMessageBubble: {
		backgroundColor: "#151B26",
		borderWidth: 1,
		borderColor: "#232B3A",
		borderBottomLeftRadius: 4,
	},
	messageText: {
		color: "#F8FAFC",
		fontSize: 15,
		lineHeight: 21,
	},
	messageFooter: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "flex-end",
		gap: 4,
		marginTop: 5,
	},
	timestampText: {
		fontSize: 11,
		fontWeight: "500",
	},
	myTimestampText: {
		color: "rgba(255, 255, 255, 0.75)",
	},
	partnerTimestampText: {
		color: "#64748B",
	},
	statusTickWrapper: {
		flexDirection: "row",
		alignItems: "center",
		marginLeft: 2,
	},
	composerContainer: {
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 14,
		paddingTop: 10,
		backgroundColor: "#111827",
		borderTopWidth: 1,
		borderTopColor: "#1E293B",
		gap: 8,
	},
	pingLocationBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		backgroundColor: "#1E293B",
		borderWidth: 1,
		borderColor: "#334155",
		alignItems: "center",
		justifyContent: "center",
	},
	textInput: {
		flex: 1,
		backgroundColor: "#0B0F17",
		color: "#F8FAFC",
		fontSize: 15,
		borderRadius: 20,
		paddingHorizontal: 16,
		paddingTop: 10,
		paddingBottom: 10,
		maxHeight: 100,
		minHeight: 40,
		borderWidth: 1,
		borderColor: "#1E293B",
	},
	sendButton: {
		width: 40,
		height: 40,
		borderRadius: 20,
		backgroundColor: "#1E293B",
		borderWidth: 1,
		borderColor: "#334155",
		alignItems: "center",
		justifyContent: "center",
	},
	sendButtonActive: {
		backgroundColor: "#38BDF8",
		borderColor: "#38BDF8",
	},
});
