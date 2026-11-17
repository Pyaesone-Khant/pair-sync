import { Ionicons } from "@expo/vector-icons";
import {
	CameraView,
	scanFromURLAsync,
	useCameraPermissions,
} from "expo-camera";
import * as Clipboard from "expo-clipboard";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	RefreshControl,
	ScrollView,
	Share,
	StyleSheet,
	Text,
	TouchableOpacity,
	View,
} from "react-native";
import {
	SafeAreaView,
	useSafeAreaInsets,
} from "react-native-safe-area-context";
import {
	PairDeviceUseCase,
	PairingPayload,
} from "../application/use-cases/pair-device.usecase";
import { getDatabaseClient } from "../infrastructure/database/database-client";
import { getSignalingChannel } from "../infrastructure/network/supabase-signaling-channel";
import {
	getDeviceKeyManager,
	getOrCreateLocalDeviceId,
} from "../infrastructure/security/device-key-manager";
import { QRCodeDisplay } from "../presentation/components/QRCodeDisplay";
import { usePairStore } from "../presentation/stores/pair-store";
import { computeSafetyNumber } from "../presentation/utils/safety-number";
import { DesignTokens } from "../constants/theme";

export default function PairingScreen() {
	const insets = useSafeAreaInsets();
	const [activeTab, setActiveTab] = useState<"myCode" | "scanner">("myCode");
	const [pairingPayload, setPairingPayload] = useState<PairingPayload | null>(
		null,
	);
	const [safetyNumber, setSafetyNumber] = useState<string>("");
	const { activePair, setPair, unpair } = usePairStore();
	const isPaired = Boolean(activePair);
	const [permission, requestPermission] = useCameraPermissions();
	const [scanned, setScanned] = useState(false);
	const [pairUseCase, setPairUseCase] = useState<PairDeviceUseCase | null>(
		null,
	);
	const [isRefreshing, setIsRefreshing] = useState(false);
	const isRefreshingRef = useRef(false);
	const [isImporting, setIsImporting] = useState(false);

	const refreshPayload = useCallback(
		async (showToast = false) => {
			if (!pairUseCase || isRefreshingRef.current) return;
			try {
				isRefreshingRef.current = true;
				setIsRefreshing(true);
				const [payload] = await Promise.all([
					pairUseCase.generatePairingPayload(),
					new Promise<void>((resolve) => setTimeout(resolve, 350)),
				]);
				setPairingPayload(payload);

				const currentPair = await getDatabaseClient()
					.getRepositories()
					.pairRepo.getActivePair();
				if (currentPair?.peerPublicKey) {
					const combined = [
						payload.publicKey,
						currentPair.peerPublicKey,
					]
						.sort()
						.join(":");
					setSafetyNumber(computeSafetyNumber(combined));
				} else {
					setSafetyNumber(computeSafetyNumber(payload.publicKey));
				}

				if (showToast) {
					Alert.alert(
						"QR Code Refreshed",
						"Fresh cryptographic payload generated. Valid for 15 minutes.",
					);
				}
			} catch (err) {
				console.warn("[PairingScreen] Failed to refresh payload:", err);
			} finally {
				isRefreshingRef.current = false;
				setIsRefreshing(false);
			}
		},
		[pairUseCase],
	);

	useEffect(() => {
		let mounted = true;

		async function initKeysAndPayload() {
			try {
				const localDeviceId = await getOrCreateLocalDeviceId();
				const keyManager = getDeviceKeyManager();
				const pairRepo = getDatabaseClient().getRepositories().pairRepo;
				const useCase = new PairDeviceUseCase(
					localDeviceId,
					keyManager,
					pairRepo,
				);

				if (!mounted) return;
				setPairUseCase(useCase);

				// Check if device already has an active pair bond in SQLite & Zustand
				const currentPair = await usePairStore.getState().loadPair();

				// Generate real cryptographic payload
				const payload = await useCase.generatePairingPayload();
				if (!mounted) return;
				setPairingPayload(payload);

				// Deterministic cryptographic safety number (Signal-style, no negative numbers)
				if (currentPair?.peerPublicKey) {
					const combined = [
						payload.publicKey,
						currentPair.peerPublicKey,
					]
						.sort()
						.join(":");
					setSafetyNumber(computeSafetyNumber(combined));
				} else if (payload.publicKey) {
					setSafetyNumber(computeSafetyNumber(payload.publicKey));
				}
			} catch (err) {
				console.warn(
					"[PairingScreen] Error initializing cryptographic keys:",
					err,
				);
			}
		}

		initKeysAndPayload();

		return () => {
			mounted = false;
		};
	}, []);

	// Auto-refresh payload when returning to screen if it has aged > 5 minutes
	useFocusEffect(
		useCallback(() => {
			usePairStore.getState().loadPair();
			if (
				pairingPayload &&
				Date.now() - pairingPayload.timestamp > 5 * 60 * 1000
			) {
				refreshPayload(false);
			}
		}, [pairingPayload, refreshPayload]),
	);

	// Listen for pairing handshake broadcast from counterparty (ADR 0001/0006)
	// Enables instant pairing without needing both devices to scan each other!
	useEffect(() => {
		if (isPaired || !pairUseCase || !pairingPayload) return;

		const signaling = getSignalingChannel();
		const unsubscribe = signaling.listenForPairingHandshake(
			pairingPayload.deviceId,
			async (counterpartyPayloadString) => {
				try {
					const verifiedPair =
						await pairUseCase.processScannedPayload(
							counterpartyPayloadString,
						);
					await setPair(verifiedPair);

					if (
						pairingPayload.publicKey &&
						verifiedPair.peerPublicKey
					) {
						const combined = [
							pairingPayload.publicKey,
							verifiedPair.peerPublicKey,
						]
							.sort()
							.join(":");
						setSafetyNumber(computeSafetyNumber(combined));
					}

					Alert.alert(
						"Partner Scanned Your QR Code!",
						"Pair bond established successfully. Real-time location and messaging are now live!",
					);
				} catch (err) {
					console.warn(
						"[PairingScreen] Failed to process incoming handshake:",
						err,
					);
				}
			},
		);

		return () => {
			unsubscribe();
		};
	}, [isPaired, pairUseCase, pairingPayload, setPair]);

	const handleShareInviteLink = async () => {
		try {
			const link = pairingPayload
				? `pairsync://pair?deviceId=${encodeURIComponent(
						pairingPayload.deviceId,
					)}&publicKey=${encodeURIComponent(pairingPayload.publicKey)}&timestamp=${
						pairingPayload.timestamp
					}&nonce=${encodeURIComponent(pairingPayload.nonce)}&sig=${encodeURIComponent(
						pairingPayload.signature,
					)}`
				: "pairsync://pair/invite";
			await Share.share({
				title: "PairSync Secure Peer Invite",
				message: `Join my private 1-to-1 sync on PairSync: ${link}`,
				url: link,
			});
		} catch (err) {
			console.warn("[PairingScreen] Share invite failed:", err);
		}
	};

	const handleCopyInviteLink = async () => {
		try {
			const link = pairingPayload
				? `pairsync://pair?deviceId=${encodeURIComponent(
						pairingPayload.deviceId,
					)}&publicKey=${encodeURIComponent(pairingPayload.publicKey)}&timestamp=${
						pairingPayload.timestamp
					}&nonce=${encodeURIComponent(pairingPayload.nonce)}&sig=${encodeURIComponent(
						pairingPayload.signature,
					)}`
				: "";
			if (!link) return;
			await Clipboard.setStringAsync(link);
			Alert.alert(
				"Invite Link Copied!",
				"Pairing invite link copied to clipboard. Send it to your partner via chat or email.",
			);
		} catch (err) {
			console.warn("[PairingScreen] Copy invite link failed:", err);
		}
	};

	const handleImportFromPhotos = async () => {
		try {
			setIsImporting(true);
			const result = await ImagePicker.launchImageLibraryAsync({
				mediaTypes: ["images"],
				allowsEditing: false,
				quality: 1,
			});

			if (
				result.canceled ||
				!result.assets ||
				result.assets.length === 0
			) {
				return;
			}

			const imageUri = result.assets[0].uri;
			const scannedCodes = await scanFromURLAsync(imageUri, ["qr"]);

			if (
				!scannedCodes ||
				scannedCodes.length === 0 ||
				!scannedCodes[0]?.data
			) {
				Alert.alert(
					"No QR Code Detected",
					"Could not find a readable QR code in the selected photo. Please make sure the screenshot or photo clearly displays your partner's PairSync QR code.",
				);
				return;
			}

			await handleBarcodeScanned({ data: scannedCodes[0].data });
		} catch (err: unknown) {
			console.warn("[PairingScreen] Photo import scan error:", err);
			const msg =
				err instanceof Error ? err.message : "Failed to scan image";
			Alert.alert("Photo Scan Failed", msg);
		} finally {
			setIsImporting(false);
		}
	};

	const handleImportFromFiles = async () => {
		try {
			setIsImporting(true);
			const result = await DocumentPicker.getDocumentAsync({
				type: ["image/*"],
				copyToCacheDirectory: true,
			});

			if (
				result.canceled ||
				!result.assets ||
				result.assets.length === 0
			) {
				return;
			}

			const fileUri = result.assets[0].uri;
			const scannedCodes = await scanFromURLAsync(fileUri, ["qr"]);

			if (
				!scannedCodes ||
				scannedCodes.length === 0 ||
				!scannedCodes[0]?.data
			) {
				Alert.alert(
					"No QR Code Detected",
					"Could not find a readable QR code in the selected file. Please ensure the image contains a clear PairSync QR code.",
				);
				return;
			}

			await handleBarcodeScanned({ data: scannedCodes[0].data });
		} catch (err: unknown) {
			console.warn("[PairingScreen] File import scan error:", err);
			const msg =
				err instanceof Error ? err.message : "Failed to scan file";
			Alert.alert("File Scan Failed", msg);
		} finally {
			setIsImporting(false);
		}
	};

	const handlePasteFromClipboard = async () => {
		try {
			const text = await Clipboard.getStringAsync();
			if (!text || text.trim().length === 0) {
				Alert.alert(
					"Clipboard Empty",
					"No pairing link or code was found in your clipboard.",
				);
				return;
			}

			const trimmed = text.trim();
			if (
				!trimmed.includes("deviceId=") &&
				!trimmed.startsWith("pairsync://") &&
				!trimmed.startsWith("{")
			) {
				Alert.alert(
					"Invalid Pairing Content",
					"The clipboard content does not look like a valid PairSync pairing link or payload.",
				);
				return;
			}

			await handleBarcodeScanned({ data: trimmed });
		} catch (err: unknown) {
			console.warn("[PairingScreen] Clipboard paste error:", err);
			const msg =
				err instanceof Error
					? err.message
					: "Failed to parse clipboard data";
			Alert.alert("Paste Failed", msg);
		}
	};

	const handleBarcodeScanned = async ({ data }: { data: string }) => {
		if (scanned || !pairUseCase) return;
		setScanned(true);

		try {
			const verifiedPair = await pairUseCase.processScannedPayload(data);
			await setPair(verifiedPair);

			// Symmetrically update safety number from combined keys
			if (pairingPayload?.publicKey && verifiedPair.peerPublicKey) {
				const combined = [
					pairingPayload.publicKey,
					verifiedPair.peerPublicKey,
				]
					.sort()
					.join(":");
				setSafetyNumber(computeSafetyNumber(combined));
			}

			// Seamlessly notify counterparty via Realtime so their phone also activates immediately!
			if (pairingPayload) {
				const signaling = getSignalingChannel();
				await signaling.sendPairingHandshake(
					verifiedPair.peerDeviceId,
					JSON.stringify(pairingPayload),
				);
			}

			Alert.alert(
				"Hardware Pairing Verified",
				"Partner identity verified via cryptographic signature scan. Pair bond established!",
			);
		} catch (err: unknown) {
			const msg =
				err instanceof Error ? err.message : "Invalid QR code payload";
			Alert.alert("Scan Failed", msg, [
				{
					text: "Scan Again",
					onPress: () => setScanned(false),
				},
			]);
		}
	};

	const handleUnpair = () => {
		Alert.alert(
			"Unpair Partner",
			"Are you sure you want to remove this pair bond? Both devices will stop sharing real-time location, safe places alerts, and encrypted chat.",
			[
				{ text: "Cancel", style: "cancel" },
				{
					text: "Unpair",
					style: "destructive",
					onPress: async () => {
						try {
							await unpair();
							setScanned(false);
							if (pairingPayload?.publicKey) {
								setSafetyNumber(
									computeSafetyNumber(
										pairingPayload.publicKey,
									),
								);
							}
							Alert.alert(
								"Device Unpaired",
								"You are ready to pair with a new partner.",
							);
						} catch (err) {
							console.warn("[PairingScreen] Unpair failed:", err);
						}
					},
				},
			],
		);
	};

	const inviteUrl = pairingPayload
		? `pairsync://pair?deviceId=${encodeURIComponent(
				pairingPayload.deviceId,
			)}&publicKey=${encodeURIComponent(pairingPayload.publicKey)}&timestamp=${
				pairingPayload.timestamp
			}&nonce=${encodeURIComponent(pairingPayload.nonce)}&sig=${encodeURIComponent(
				pairingPayload.signature,
			)}`
		: "";

	return (
		<SafeAreaView edges={["top", "left", "right"]} style={styles.safeArea}>
			<View style={styles.container}>
				{/* Consistent Top Header */}
				<View style={styles.header}>
					<View style={styles.headerTitleRow}>
						<View style={styles.titleContainer}>
							<Text style={styles.title}>Pairing Ceremony</Text>
						</View>

						{/* Bond Status Badge */}
						<View
							style={[
								styles.bondBadge,
								isPaired
									? styles.bondBadgeActive
									: styles.bondBadgeInactive,
							]}
						>
							<Ionicons
								name={
									isPaired
										? "checkmark-circle"
										: "radio-outline"
								}
								size={11}
								color={
									isPaired
										? DesignTokens.colors.accentEmerald
										: DesignTokens.colors.accentCyan
								}
							/>
							<Text
								style={[
									styles.bondBadgeText,
									isPaired
										? styles.bondBadgeTextActive
										: styles.bondBadgeTextInactive,
								]}
							>
								{isPaired ? "Bond Active" : "Awaiting Pair"}
							</Text>
						</View>
					</View>
				</View>

				{/* Tab Switcher */}
				<View style={styles.tabSwitcher}>
					<TouchableOpacity
						style={[
							styles.switchBtn,
							activeTab === "myCode" && styles.switchBtnActive,
						]}
						onPress={() => setActiveTab("myCode")}
					>
						<Ionicons
							name="qr-code-outline"
							size={15}
							color={
								activeTab === "myCode"
									? DesignTokens.colors.accentCyan
									: DesignTokens.colors.textSecondary
							}
						/>
						<Text
							style={[
								styles.switchBtnText,
								activeTab === "myCode" &&
									styles.switchBtnTextActive,
							]}
						>
							My QR Code
						</Text>
					</TouchableOpacity>

					<TouchableOpacity
						style={[
							styles.switchBtn,
							activeTab === "scanner" && styles.switchBtnActive,
						]}
						onPress={() => setActiveTab("scanner")}
					>
						<Ionicons
							name="scan-outline"
							size={15}
							color={
								activeTab === "scanner"
									? DesignTokens.colors.accentCyan
									: DesignTokens.colors.textSecondary
							}
						/>
						<Text
							style={[
								styles.switchBtnText,
								activeTab === "scanner" &&
									styles.switchBtnTextActive,
							]}
						>
							Scan Partner
						</Text>
					</TouchableOpacity>
				</View>

				<ScrollView
					contentContainerStyle={[
						styles.scrollContent,
						{
							paddingBottom: Math.max(
								insets.bottom + DesignTokens.spacing.xl,
								DesignTokens.spacing.xxxl,
							),
						},
					]}
					showsVerticalScrollIndicator={false}
					alwaysBounceVertical={activeTab === "myCode"}
					refreshControl={
						activeTab === "myCode" ? (
							<RefreshControl
								refreshing={isRefreshing}
								onRefresh={() => refreshPayload(false)}
								tintColor={DesignTokens.colors.accentCyan}
								colors={[DesignTokens.colors.accentCyan]}
							/>
						) : undefined
					}
				>
					{activeTab === "myCode" ? (
						<View style={styles.codeContainer}>
							{/* Real High-Resolution Scannable QR Box */}
							<View style={styles.qrCard}>
								<Text style={styles.qrLabel}>
									Pairing QR Code
								</Text>
								<View style={styles.qrWhiteTile}>
									{inviteUrl ? (
										<QRCodeDisplay
											value={inviteUrl}
											size={196}
										/>
									) : (
										<ActivityIndicator
											size="large"
											color={DesignTokens.colors.accentCyan}
										/>
									)}
									{isRefreshing && inviteUrl && (
										<View
											style={styles.qrLoadingOverlay}
											testID="qr-refresh-spinner"
										>
											<ActivityIndicator
												size="large"
												color={DesignTokens.colors.accentCyan}
											/>
										</View>
									)}
								</View>
								<Text style={styles.qrExpiryHint}>
									Pull down to refresh QR • Valid for 15 minutes
								</Text>
							</View>

							{/* Cryptographic Safety Number */}
							<View style={styles.safetyCard}>
								<View style={styles.safetyHeaderRow}>
									<Ionicons
										name="shield-checkmark-outline"
										size={14}
										color={DesignTokens.colors.accentEmerald}
									/>
									<Text style={styles.safetyLabel}>
										Safety Number
									</Text>
								</View>
								<Text style={styles.safetyNumber}>
									{safetyNumber || "Generating..."}
								</Text>
							</View>

							{/* Remote Invite Buttons */}
							<View style={styles.shareButtonsContainer}>
								<TouchableOpacity
									style={styles.copyLinkBtn}
									onPress={handleShareInviteLink}
								>
									<Ionicons
										name="share-social-outline"
										size={16}
										color={DesignTokens.colors.bgPrimary}
									/>
									<Text style={styles.copyLinkText}>
										Share Invite Link
									</Text>
								</TouchableOpacity>

								<TouchableOpacity
									style={styles.copySecondaryBtn}
									onPress={handleCopyInviteLink}
									activeOpacity={0.75}
								>
									<Ionicons
										name="copy-outline"
										size={16}
										color={DesignTokens.colors.accentCyan}
									/>
									<Text style={styles.copySecondaryBtnText}>
										Copy Link
									</Text>
								</TouchableOpacity>
							</View>

							{/* Unpair Action if Paired */}
							{isPaired && (
								<TouchableOpacity
									style={styles.unpairBtn}
									onPress={handleUnpair}
									activeOpacity={0.8}
								>
									<Ionicons
										name="link-outline"
										size={16}
										color={DesignTokens.colors.accentDanger}
									/>
									<Text style={styles.unpairBtnText}>
										Unpair Device
									</Text>
								</TouchableOpacity>
							)}
						</View>
					) : (
						<View style={styles.scannerContainer}>
							<View style={styles.viewfinderCard}>
								<View style={styles.viewfinderBox}>
									{permission?.granted ? (
										<CameraView
											style={StyleSheet.absoluteFill}
											facing="back"
											barcodeScannerSettings={{
												barcodeTypes: ["qr"],
											}}
											onBarcodeScanned={
												scanned
													? undefined
													: handleBarcodeScanned
											}
										/>
									) : (
										<View style={styles.permissionPrompt}>
											<Ionicons
												name="camera-outline"
												size={40}
												color={DesignTokens.colors.textMuted}
											/>
											<Text style={styles.permissionText}>
												Camera access required to scan
												partner QR code
											</Text>
											<TouchableOpacity
												style={styles.permissionBtn}
												onPress={requestPermission}
											>
												<Text
													style={
														styles.permissionBtnText
													}
												>
													Enable Camera
												</Text>
											</TouchableOpacity>
										</View>
									)}

									{/* Four Corner Brackets */}
									<View style={styles.viewfinderCornerTL} />
									<View style={styles.viewfinderCornerTR} />
									<View style={styles.viewfinderCornerBL} />
									<View style={styles.viewfinderCornerBR} />

									{/* Center Crosshair if permission granted */}
									{permission?.granted && (
										<Ionicons
											name="scan-outline"
											size={48}
											color={DesignTokens.colors.cyanBorderStrong}
										/>
									)}
								</View>
							</View>

							{/* Remote Pairing Options (Photos, Files, Clipboard) */}
							<View style={styles.remotePairingCard}>
								<View style={styles.remoteHeaderRow}>
									<Ionicons
										name="cloud-download-outline"
										size={16}
										color={DesignTokens.colors.accentCyan}
									/>
									<Text style={styles.remoteTitle}>
										Remote Pairing (Not Together)
									</Text>
								</View>
								<Text style={styles.remoteSubtitle}>
									Import a shared QR screenshot from
									Photos/Files or paste a pairing link sent by
									your partner.
								</Text>

								<View style={styles.importButtonsRow}>
									<TouchableOpacity
										style={styles.importBtn}
										onPress={handleImportFromPhotos}
										disabled={isImporting}
										activeOpacity={0.75}
									>
										<Ionicons
											name="images-outline"
											size={17}
											color={DesignTokens.colors.accentCyan}
										/>
										<Text style={styles.importBtnText}>
											Photos
										</Text>
									</TouchableOpacity>

									<TouchableOpacity
										style={styles.importBtn}
										onPress={handleImportFromFiles}
										disabled={isImporting}
										activeOpacity={0.75}
									>
										<Ionicons
											name="folder-open-outline"
											size={17}
											color={DesignTokens.colors.accentCyan}
										/>
										<Text style={styles.importBtnText}>
											Files
										</Text>
									</TouchableOpacity>

									<TouchableOpacity
										style={styles.importBtn}
										onPress={handlePasteFromClipboard}
										disabled={isImporting}
										activeOpacity={0.75}
									>
										<Ionicons
											name="clipboard-outline"
											size={17}
											color={DesignTokens.colors.accentCyan}
										/>
										<Text style={styles.importBtnText}>
											Paste
										</Text>
									</TouchableOpacity>
								</View>

								{isImporting && (
									<View style={styles.importingOverlay}>
										<ActivityIndicator
											size="small"
											color={DesignTokens.colors.accentCyan}
										/>
										<Text style={styles.importingText}>
											Decoding QR code from image...
										</Text>
									</View>
								)}
							</View>

							{isPaired ? (
								<View style={styles.pairedCard}>
									<View style={styles.pairedRow}>
										<Ionicons
											name="checkmark-circle"
											size={20}
											color={DesignTokens.colors.accentEmerald}
										/>
										<View style={styles.pairedTextCol}>
											<Text style={styles.pairedTitle}>
												Bond Verified & Active
											</Text>
											<Text style={styles.pairedSubtitle}>
												Paired with{" "}
												{activePair?.peerDeviceId ??
													"Remote Partner"}
											</Text>
										</View>
									</View>
									<TouchableOpacity
										style={styles.unpairSecondaryBtn}
										onPress={handleUnpair}
										activeOpacity={0.8}
									>
										<Ionicons
											name="trash-outline"
											size={15}
											color={DesignTokens.colors.accentDanger}
										/>
										<Text
											style={
												styles.unpairSecondaryBtnText
											}
										>
											Unpair Partner
										</Text>
									</TouchableOpacity>
								</View>
							) : (
								scanned && (
									<TouchableOpacity
										style={styles.rescanBtn}
										onPress={() => setScanned(false)}
										activeOpacity={0.8}
									>
										<Ionicons
											name="refresh-outline"
											size={16}
											color={DesignTokens.colors.accentCyan}
										/>
										<Text style={styles.rescanBtnText}>
											Scan Again
										</Text>
									</TouchableOpacity>
								)
							)}
						</View>
					)}
				</ScrollView>
			</View>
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
	},
	header: {
		paddingHorizontal: DesignTokens.spacing.xxl,
		paddingTop: DesignTokens.spacing.xl,
		paddingBottom: DesignTokens.spacing.base,
	},
	headerTitleRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
	},
	titleContainer: {
		flex: 1,
		marginRight: DesignTokens.spacing.base,
	},
	title: {
		color: DesignTokens.colors.textPrimary,
		...DesignTokens.typography.screenTitle,
	},
	bondBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: DesignTokens.spacing.xs,
		paddingHorizontal: DesignTokens.spacing.compact,
		paddingVertical: 5,
		borderRadius: DesignTokens.radii.md,
		borderWidth: 1,
	},
	bondBadgeActive: {
		backgroundColor: DesignTokens.colors.emeraldTintMedium,
		borderColor: DesignTokens.colors.accentEmerald,
	},
	bondBadgeInactive: {
		backgroundColor: DesignTokens.colors.cyanTint,
		borderColor: DesignTokens.colors.accentCyan,
	},
	bondBadgeText: {
		...DesignTokens.typography.badge,
	},
	bondBadgeTextActive: {
		color: DesignTokens.colors.accentEmerald,
	},
	bondBadgeTextInactive: {
		color: DesignTokens.colors.accentCyan,
	},
	tabSwitcher: {
		flexDirection: "row",
		backgroundColor: DesignTokens.colors.bgCard,
		marginHorizontal: DesignTokens.spacing.xl,
		marginTop: DesignTokens.spacing.sm,
		marginBottom: DesignTokens.spacing.lg,
		borderRadius: DesignTokens.radii.base,
		padding: DesignTokens.spacing.xs,
		borderWidth: 1,
		borderColor: DesignTokens.colors.borderSubtle,
	},
	switchBtn: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: DesignTokens.spacing.sm,
		paddingVertical: 9,
		borderRadius: DesignTokens.radii.sm,
	},
	switchBtnActive: {
		backgroundColor: DesignTokens.colors.bgElevated,
		borderWidth: 1,
		borderColor: DesignTokens.colors.borderFocus,
	},
	switchBtnText: {
		color: DesignTokens.colors.textSecondary,
		...DesignTokens.typography.caption,
	},
	switchBtnTextActive: {
		color: DesignTokens.colors.accentCyan,
		fontWeight: DesignTokens.typography.weights.semibold,
	},
	scrollContent: {
		paddingHorizontal: DesignTokens.spacing.xl,
		paddingBottom: DesignTokens.spacing.xxl,
	},
	codeContainer: {
		alignItems: "center",
	},
	qrCard: {
		width: "100%",
		backgroundColor: DesignTokens.colors.bgCard,
		borderRadius: DesignTokens.radii.xl,
		padding: DesignTokens.spacing.xxl,
		alignItems: "center",
		borderWidth: 1,
		borderColor: DesignTokens.colors.borderSubtle,
		marginBottom: DesignTokens.spacing.base,
		shadowColor: DesignTokens.colors.black,
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.25,
		shadowRadius: 8,
	},
	qrWhiteTile: {
		backgroundColor: DesignTokens.colors.white,
		borderRadius: DesignTokens.radii.card,
		padding: DesignTokens.spacing.base,
		width: 220,
		height: 220,
		justifyContent: "center",
		alignItems: "center",
		marginVertical: DesignTokens.spacing.compact,
		shadowColor: DesignTokens.colors.accentCyan,
		shadowOpacity: 0.2,
		shadowRadius: 10,
		position: "relative",
		overflow: "hidden",
	},
	qrLoadingOverlay: {
		position: "absolute",
		top: 0,
		right: 0,
		bottom: 0,
		left: 0,
		backgroundColor: DesignTokens.colors.overlayDark,
		justifyContent: "center",
		alignItems: "center",
		borderRadius: DesignTokens.radii.card,
	},
	qrImage: {
		width: 200,
		height: 200,
	},
	qrLabel: {
		color: DesignTokens.colors.textPrimary,
		...DesignTokens.typography.bodyLg,
		fontWeight: DesignTokens.typography.weights.bold,
		letterSpacing: -0.3,
	},
	qrExpiryHint: {
		color: DesignTokens.colors.textMuted,
		...DesignTokens.typography.badge,
		fontWeight: DesignTokens.typography.weights.regular,
		marginTop: DesignTokens.spacing.sm,
		textAlign: "center",
	},
	safetyCard: {
		backgroundColor: DesignTokens.colors.bgCard,
		borderRadius: DesignTokens.radii.xl,
		padding: DesignTokens.spacing.xl,
		width: "100%",
		borderWidth: 1,
		borderColor: DesignTokens.colors.borderSubtle,
		alignItems: "center",
		marginBottom: DesignTokens.spacing.lg,
	},
	safetyHeaderRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: DesignTokens.spacing.sm,
		marginBottom: DesignTokens.spacing.xs,
	},
	safetyLabel: {
		color: DesignTokens.colors.textSecondary,
		fontSize: DesignTokens.typography.badge.fontSize,
		textTransform: "uppercase",
		letterSpacing: 0.5,
		fontWeight: DesignTokens.typography.weights.semibold,
	},
	safetyNumber: {
		color: DesignTokens.colors.accentCyan,
		...DesignTokens.typography.cardTitle,
		fontWeight: DesignTokens.typography.weights.bold,
		letterSpacing: 1.5,
		marginVertical: DesignTokens.spacing.sm,
		fontVariant: ["tabular-nums"],
	},
	shareButtonsContainer: {
		width: "100%",
		flexDirection: "row",
		gap: DesignTokens.spacing.compact,
		marginTop: DesignTokens.spacing.xs,
	},
	copyLinkBtn: {
		flex: 1,
		backgroundColor: DesignTokens.colors.accentCyan,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: DesignTokens.spacing.sm,
		paddingVertical: DesignTokens.spacing.base,
		borderRadius: DesignTokens.radii.base,
		shadowColor: DesignTokens.colors.accentCyan,
		shadowOffset: { width: 0, height: 2 },
		shadowOpacity: 0.25,
		shadowRadius: 6,
	},
	copyLinkText: {
		color: DesignTokens.colors.bgPrimary,
		...DesignTokens.typography.captionBold,
		fontWeight: DesignTokens.typography.weights.bold,
	},
	copySecondaryBtn: {
		flex: 1,
		backgroundColor: DesignTokens.colors.bgElevated,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: DesignTokens.spacing.sm,
		paddingVertical: DesignTokens.spacing.base,
		borderRadius: DesignTokens.radii.base,
		borderWidth: 1,
		borderColor: DesignTokens.colors.accentCyan,
	},
	copySecondaryBtnText: {
		color: DesignTokens.colors.accentCyan,
		...DesignTokens.typography.captionBold,
		fontWeight: DesignTokens.typography.weights.bold,
	},
	unpairBtn: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: DesignTokens.spacing.md,
		width: "100%",
		paddingVertical: DesignTokens.spacing.base,
		borderRadius: DesignTokens.radii.base,
		borderWidth: 1,
		borderColor: DesignTokens.colors.dangerBorderStrong,
		backgroundColor: DesignTokens.colors.dangerTintSubtle,
		marginTop: DesignTokens.spacing.compact,
	},
	unpairBtnText: {
		color: DesignTokens.colors.accentDanger,
		...DesignTokens.typography.label,
	},
	scannerContainer: {
		alignItems: "center",
	},
	viewfinderCard: {
		width: "100%",
		backgroundColor: DesignTokens.colors.bgCard,
		borderRadius: DesignTokens.radii.xl,
		padding: DesignTokens.spacing.xxl,
		alignItems: "center",
		borderWidth: 1,
		borderColor: DesignTokens.colors.borderSubtle,
		marginBottom: DesignTokens.spacing.xl,
	},
	viewfinderBox: {
		width: 250,
		height: 250,
		backgroundColor: DesignTokens.colors.bgPrimary,
		borderRadius: DesignTokens.radii.card,
		position: "relative",
		justifyContent: "center",
		alignItems: "center",
		overflow: "hidden",
		borderWidth: 1,
		borderColor: DesignTokens.colors.borderSubtle,
	},
	permissionPrompt: {
		alignItems: "center",
		paddingHorizontal: DesignTokens.spacing.xxl,
		gap: DesignTokens.spacing.md,
	},
	permissionText: {
		color: DesignTokens.colors.textSecondary,
		...DesignTokens.typography.screenSubtitle,
		textAlign: "center",
		lineHeight: 16,
	},
	permissionBtn: {
		backgroundColor: DesignTokens.colors.bgElevated,
		paddingHorizontal: DesignTokens.spacing.lg,
		paddingVertical: 7,
		borderRadius: DesignTokens.radii.sm,
		borderWidth: 1,
		borderColor: DesignTokens.colors.accentCyan,
		marginTop: DesignTokens.spacing.xs,
	},
	permissionBtnText: {
		color: DesignTokens.colors.accentCyan,
		...DesignTokens.typography.metaBold,
	},
	viewfinderCornerTL: {
		position: "absolute",
		top: DesignTokens.spacing.base,
		left: DesignTokens.spacing.base,
		width: 24,
		height: 24,
		borderTopWidth: 3,
		borderLeftWidth: 3,
		borderColor: DesignTokens.colors.accentCyan,
	},
	viewfinderCornerTR: {
		position: "absolute",
		top: DesignTokens.spacing.base,
		right: DesignTokens.spacing.base,
		width: 24,
		height: 24,
		borderTopWidth: 3,
		borderRightWidth: 3,
		borderColor: DesignTokens.colors.accentCyan,
	},
	viewfinderCornerBL: {
		position: "absolute",
		bottom: DesignTokens.spacing.base,
		left: DesignTokens.spacing.base,
		width: 24,
		height: 24,
		borderBottomWidth: 3,
		borderLeftWidth: 3,
		borderColor: DesignTokens.colors.accentCyan,
	},
	viewfinderCornerBR: {
		position: "absolute",
		bottom: DesignTokens.spacing.base,
		right: DesignTokens.spacing.base,
		width: 24,
		height: 24,
		borderBottomWidth: 3,
		borderRightWidth: 3,
		borderColor: DesignTokens.colors.accentCyan,
	},
	pairedCard: {
		width: "100%",
		backgroundColor: DesignTokens.colors.bgCard,
		borderRadius: DesignTokens.radii.card,
		padding: DesignTokens.spacing.card,
		borderWidth: 1,
		borderColor: DesignTokens.colors.borderSubtle,
		gap: DesignTokens.spacing.lg,
	},
	pairedRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: DesignTokens.spacing.base,
	},
	pairedTextCol: {
		flex: 1,
	},
	pairedTitle: {
		color: DesignTokens.colors.textPrimary,
		...DesignTokens.typography.bodyBold,
	},
	pairedSubtitle: {
		color: DesignTokens.colors.textSecondary,
		...DesignTokens.typography.screenSubtitle,
		marginTop: DesignTokens.spacing.xxs,
	},
	unpairSecondaryBtn: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: DesignTokens.spacing.sm,
		paddingVertical: DesignTokens.spacing.compact,
		borderRadius: DesignTokens.radii.md,
		backgroundColor: DesignTokens.colors.dangerTintLight,
		borderWidth: 1,
		borderColor: DesignTokens.colors.dangerBorder,
	},
	unpairSecondaryBtnText: {
		color: DesignTokens.colors.accentDanger,
		...DesignTokens.typography.captionBold,
	},
	rescanBtn: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: DesignTokens.spacing.md,
		width: "100%",
		paddingVertical: DesignTokens.spacing.base,
		borderRadius: DesignTokens.radii.base,
		backgroundColor: DesignTokens.colors.bgElevated,
		borderWidth: 1,
		borderColor: DesignTokens.colors.accentCyan,
	},
	rescanBtnText: {
		color: DesignTokens.colors.accentCyan,
		...DesignTokens.typography.label,
	},
	remotePairingCard: {
		width: "100%",
		backgroundColor: DesignTokens.colors.bgCard,
		borderRadius: DesignTokens.radii.xl,
		padding: DesignTokens.spacing.xl,
		borderWidth: 1,
		borderColor: DesignTokens.colors.borderSubtle,
		marginBottom: DesignTokens.spacing.xl,
	},
	remoteHeaderRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: DesignTokens.spacing.md,
		marginBottom: DesignTokens.spacing.sm,
	},
	remoteTitle: {
		color: DesignTokens.colors.textPrimary,
		...DesignTokens.typography.button,
		letterSpacing: -0.2,
	},
	remoteSubtitle: {
		color: DesignTokens.colors.textSecondary,
		...DesignTokens.typography.screenSubtitle,
		lineHeight: 17,
		marginBottom: DesignTokens.spacing.lg,
	},
	importButtonsRow: {
		flexDirection: "row",
		gap: DesignTokens.spacing.compact,
		width: "100%",
	},
	importBtn: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: DesignTokens.spacing.sm,
		backgroundColor: DesignTokens.colors.bgElevated,
		paddingVertical: 11,
		borderRadius: DesignTokens.radii.md,
		borderWidth: 1,
		borderColor: DesignTokens.colors.cyanBorder,
	},
	importBtnText: {
		color: DesignTokens.colors.textPrimary,
		...DesignTokens.typography.captionBold,
	},
	importingOverlay: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: DesignTokens.spacing.md,
		marginTop: DesignTokens.spacing.base,
		paddingVertical: DesignTokens.spacing.md,
		backgroundColor: DesignTokens.colors.cyanTintSubtle,
		borderRadius: DesignTokens.radii.sm,
	},
	importingText: {
		color: DesignTokens.colors.accentCyan,
		...DesignTokens.typography.meta,
	},
});
