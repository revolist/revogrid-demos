import 'vue'

declare module 'vue' {
    interface HTMLAttributes {
        'data-theme'?: 'dark' | 'light'
        'data-demo-action'?: string
    }
}
