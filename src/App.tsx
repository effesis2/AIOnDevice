import React, { useState, useEffect } from 'react'
import { StatusBar } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { chatAI } from './engine/ChatAIEngine'
import DownloadScreen from './screens/DownloadScreen'
import ChatScreen from './screens/ChatScreen'

type AppState = 'checking' | 'download' | 'chat'

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>('checking')

  useEffect(() => {
    checkModelReady()
  }, [])

  const checkModelReady = async () => {
    if (chatAI.isReady()) {
      setAppState('chat')
      return
    }
    // Model belum ready, perlu download/initialize
    setAppState('download')
  }

  const handleDownloadComplete = () => {
    setAppState('chat')
  }

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor="#1a1a2e" />
      {appState === 'checking' && null}
      {appState === 'download' && (
        <DownloadScreen onComplete={handleDownloadComplete} />
      )}
      {appState === 'chat' && <ChatScreen />}
    </SafeAreaProvider>
  )
}

export default App
