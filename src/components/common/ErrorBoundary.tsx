import ds from '@/styles/shared/DesignSystem.module.scss'
import styles from '@/components/common/ErrorBoundary.module.scss'
import React, { Component, ErrorInfo, ReactNode } from 'react'
import { CloudOff, TriangleAlert } from 'lucide-react'
import EmptyState from '@/components/common/EmptyState'
import { PageLoadError } from '@/utils/lazyPage'

interface Props {
  children: ReactNode
  fallback?: ReactNode
  /** Une autre page : l'erreur de la précédente s'efface */
  resetKey?: string
}

interface State {
  hasError: boolean
  error: Error | null
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo)
  }

  componentDidUpdate(previous: Props) {
    if (this.state.hasError && previous.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null })
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null })
    // L'accueil de l'app, sous son préfixe s'il y en a un : pas la racine du site.
    window.location.href = import.meta.env.BASE_URL
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback
      }

      if (this.state.error instanceof PageLoadError) {
        return (
          <EmptyState
            icon={CloudOff}
            title="Cette page ne répond pas"
            action={
              <button
                type="button"
                className={`${ds.btn} ${ds.btnSecondary}`}
                onClick={() => window.location.reload()}
              >
                Réessayer
              </button>
            }
          />
        )
      }

      return (
        <div className={styles.root}>
          <div className={styles.content}>
            <div className={styles.icon}>
              <TriangleAlert size={40} aria-hidden="true" />
            </div>
            <h1 className={styles.title}>Oups ! Une erreur est survenue</h1>
            <p className={styles.message}>L'application a rencontré un problème inattendu.</p>
            {import.meta.env.DEV && this.state.error && (
              <details className={styles.details}>
                <summary>Détails de l'erreur (développement)</summary>
                <pre className={styles.stack}>
                  {this.state.error.toString()}
                  {this.state.error.stack}
                </pre>
              </details>
            )}
            <div className={styles.actions}>
              <button className={`${ds.btn} ${ds.btnPrimary}`} onClick={this.handleReset}>
                Retour à l'accueil
              </button>
              <button
                className={`${ds.btn} ${ds.btnSecondary}`}
                onClick={() => window.location.reload()}
              >
                Recharger la page
              </button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
