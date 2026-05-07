import React, { useState, useCallback } from 'react'
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Icon from 'react-native-vector-icons/MaterialIcons'
import { chatAI, DownloadProgress } from '../engine/ChatAIEngine'

interface Props {
  onComplete: () => void
}

type Status = 'idle' | 'downloading' | 'loading' | 'error'

const { width } = Dimensions.get('window')

const DownloadScreen: React.FC<Props> = ({ onComplete }) => {
  const [status, setStatus] = useState<Status>('idle')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [progressAnim] = useState(new Animated.Value(0))

  const updateProgress = useCallback(
    (p: DownloadProgress) => {
      setProgress(p.percentage)
      Animated.timing(progressAnim, {
        toValue: p.percentage,
        duration: 300,
        useNativeDriver: false,
      }).start()
    },
    [progressAnim],
  )

  const handleDownload = async () => {
    setStatus('downloading')
    setError(null)
    setProgress(0)
    progressAnim.setValue(0)

    try {
      await chatAI.initialize((p) => {
        if (p.percentage < 100) {
          updateProgress(p)
        } else {
          setStatus('loading')
          updateProgress(p)
        }
      })
      onComplete()
    } catch (err: any) {
      setStatus('error')
      setError(err?.message || 'Download gagal. Coba lagi.')
    }
  }

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  })

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Icon */}
        <View style={styles.iconContainer}>
          <Icon name="smart-toy" size={80} color="#6c63ff" />
        </View>

        {/* Title */}
        <Text style={styles.title}>AI Chat Assistant</Text>
        <Text style={styles.subtitle}>
          Untuk menggunakan AI Chat, kamu perlu download model AI terlebih
          dahulu (~415 MB).
        </Text>

        {/* Status area */}
        {status === 'idle' && (
          <View style={styles.infoBox}>
            <Icon name="info-outline" size={20} color="#6c63ff" />
            <Text style={styles.infoText}>
              Model akan disimpan di perangkat kamu. Download hanya perlu
              dilakukan sekali.
            </Text>
          </View>
        )}

        {(status === 'downloading' || status === 'loading') && (
          <View style={styles.progressSection}>
            <View style={styles.progressBarBg}>
              <Animated.View
                style={[styles.progressBarFill, { width: progressWidth }]}
              />
            </View>
            <Text style={styles.progressText}>
              {status === 'loading'
                ? 'Memuat model ke memory...'
                : `Downloading... ${progress}%`}
            </Text>
          </View>
        )}

        {status === 'error' && (
          <View style={styles.errorBox}>
            <Icon name="error-outline" size={20} color="#ff6b6b" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Action button */}
        {(status === 'idle' || status === 'error') && (
          <TouchableOpacity
            style={styles.downloadButton}
            onPress={handleDownload}
            activeOpacity={0.8}>
            <Icon
              name={status === 'error' ? 'refresh' : 'download'}
              size={24}
              color="#fff"
            />
            <Text style={styles.downloadButtonText}>
              {status === 'error' ? 'Coba Lagi' : 'Download Model'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Size info */}
        <Text style={styles.sizeInfo}>
          Pastikan kamu punya koneksi internet yang stabil dan ruang
          penyimpanan yang cukup.
        </Text>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(108, 99, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 12,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    color: '#a0a0b0',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(108, 99, 255, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 32,
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: '#b0b0c0',
    lineHeight: 20,
  },
  progressSection: {
    width: '100%',
    marginBottom: 32,
  },
  progressBarBg: {
    width: '100%',
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#6c63ff',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 14,
    color: '#a0a0b0',
    textAlign: 'center',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(255, 107, 107, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    gap: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: '#ff6b6b',
    lineHeight: 20,
  },
  downloadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6c63ff',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    gap: 10,
    width: '100%',
    elevation: 4,
    shadowColor: '#6c63ff',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  downloadButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  sizeInfo: {
    fontSize: 12,
    color: '#606070',
    textAlign: 'center',
    marginTop: 24,
    lineHeight: 18,
  },
})

export default DownloadScreen
