import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fontes empacotadas com o sistema (antes vinham do Google Fonts): funcionam sem internet.
import '@fontsource/inter/latin-300.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/dm-serif-display/latin-400.css'
import '@fontsource/dm-serif-display/latin-400-italic.css'
import './index.css'
import App from './App.jsx'
// Por último, para valer sobre os estilos de cada tela no celular.
import './mobile.css'
// Proposta de visual Caloroso: cores, fontes, cantos e sombras do sistema todo.
import './visual.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
