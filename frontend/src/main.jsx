import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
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
