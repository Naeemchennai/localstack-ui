import { ChevronRight, Home } from 'lucide-react'
import { Link } from 'react-router-dom'

interface BreadcrumbItem {
    label: string
    path?: string
    onClick?: () => void
}

interface BreadcrumbProps {
    items: BreadcrumbItem[]
    homeLabel?: string
    homePath?: string
}

export default function Breadcrumb({
    items,
    homeLabel = 'Home',
    homePath = '/'
}: BreadcrumbProps) {
    return (
        <nav className="flex items-center text-sm text-gray-500 mb-4">
            <Link
                to={homePath}
                className="flex items-center hover:text-primary-600 transition-colors"
            >
                <Home className="w-4 h-4 mr-1" />
                {homeLabel}
            </Link>

            {items.map((item, index) => (
                <div key={index} className="flex items-center">
                    <ChevronRight className="w-4 h-4 mx-2 text-gray-400" />
                    {item.path ? (
                        <Link
                            to={item.path}
                            className="hover:text-primary-600 transition-colors font-medium text-gray-700"
                        >
                            {item.label}
                        </Link>
                    ) : item.onClick ? (
                        <button
                            onClick={item.onClick}
                            className="hover:text-primary-600 transition-colors font-medium text-gray-700"
                        >
                            {item.label}
                        </button>
                    ) : (
                        <span className="font-medium text-gray-900">
                            {item.label}
                        </span>
                    )}
                </div>
            ))}
        </nav>
    )
}
