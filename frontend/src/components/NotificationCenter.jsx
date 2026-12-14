
import { useEffect, useRef, useState } from 'react'

import {
  Bell,
  Receipt,
  Zap,
  Lightbulb,
  Check,
  CheckCheck,
  X,
  Trash2,
  BellOff,
} from 'lucide-react'

const STORAGE_KEY = 'smart-watt-notifications'

const initialNotifications = [
  {
    id: 1,
    type: 'welcome',
    title: 'Welcome to Smart Watt',
    message: 'Your notification centre is ready.',
    read: false,
  },
  {
    id: 2,
    type: 'energy',
    title: 'Energy Advisor',
    message: 'Visit Energy Advisor to review your energy-saving recommendations.',
    read: false,
  },
  {
    id: 3,
    type: 'bill',
    title: 'Bill History',
    message: 'You can review your saved electricity bill estimates anytime.',
    read: false,
  },
]

function getInitialNotifications() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)

    if (saved !== null) {
      const parsed = JSON.parse(saved)
      return Array.isArray(parsed) ? parsed : initialNotifications
    }
  } catch (error) {
    console.error('Notification loading error:', error)
  }

  return initialNotifications
}

function NotificationCenter({ darkMode = true }) {
  const [notifications, setNotifications] = useState(
    getInitialNotifications
  )

  const [isOpen, setIsOpen] = useState(false)

  const containerRef = useRef(null)

  const unreadCount = notifications.filter(
    (notification) => !notification.read
  ).length

  // Save notifications in localStorage
  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(notifications)
    )
  }, [notifications])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleOutsideClick)

    return () => {
      document.removeEventListener(
        'mousedown',
        handleOutsideClick
      )
    }
  }, [])

  // Close dropdown using Escape
  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    window.addEventListener('keydown', handleEscape)

    return () => {
      window.removeEventListener('keydown', handleEscape)
    }
  }, [])

  // Notification icon
  const getNotificationIcon = (type) => {
    switch (type) {
      case 'bill':
        return Receipt

      case 'meter':
        return Zap

      case 'energy':
        return Lightbulb

      default:
        return Bell
    }
  }

  const getNotificationColor = (type) => {
    switch (type) {
      case 'bill':
        return 'text-blue-500 bg-blue-500/10'

      case 'meter':
        return 'text-emerald-500 bg-emerald-500/10'

      case 'energy':
        return 'text-amber-500 bg-amber-500/10'

      default:
        return 'text-purple-500 bg-purple-500/10'
    }
  }

  // Mark individual notification as read
  const markAsRead = (id) => {
    setNotifications((previous) =>
      previous.map((notification) =>
        notification.id === id
          ? { ...notification, read: true }
          : notification
      )
    )
  }

  // Mark all notifications as read
  const markAllAsRead = () => {
    setNotifications((previous) =>
      previous.map((notification) => ({
        ...notification,
        read: true,
      }))
    )
  }

  // Delete individual notification
  const deleteNotification = (id) => {
    setNotifications((previous) =>
      previous.filter((notification) => notification.id !== id)
    )
  }

  // Clear all notifications
  const clearAll = () => {
    setNotifications([])
  }

  const panelStyle = darkMode
    ? 'bg-slate-900 border-slate-700 text-white'
    : 'bg-white border-slate-200 text-slate-900'

  const mutedText = darkMode
    ? 'text-slate-400'
    : 'text-slate-500'

  return (
    <div className="relative" ref={containerRef}>

      {/* Notification Bell */}
      <button
        onClick={() => setIsOpen((previous) => !previous)}
        className={`relative p-2 rounded-lg transition ${
          darkMode
            ? 'hover:bg-slate-800'
            : 'hover:bg-slate-100'
        }`}
        title="Notifications"
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={isOpen}
      >
        <Bell size={20} />

        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Notification Dropdown */}
      {isOpen && (
        <div
          className={`absolute right-0 top-full mt-3 w-[calc(100vw-2rem)] max-w-[380px] rounded-2xl border shadow-2xl z-50 overflow-hidden ${panelStyle}`}
        >

          {/* Header */}
          <div className={`flex items-center justify-between p-4 border-b ${
            darkMode ? 'border-slate-700' : 'border-slate-200'
          }`}>
            <div>
              <h3 className="font-bold text-base">
                Notifications
              </h3>

              <p className={`text-xs mt-1 ${mutedText}`}>
                {unreadCount} unread notification
                {unreadCount !== 1 ? 's' : ''}
              </p>
            </div>

            <button
              onClick={() => setIsOpen(false)}
              className={`p-2 rounded-lg ${
                darkMode
                  ? 'hover:bg-slate-800'
                  : 'hover:bg-slate-100'
              }`}
              aria-label="Close notifications"
            >
              <X size={18} />
            </button>
          </div>

          {/* Action Buttons */}
          {notifications.length > 0 && (
            <div className={`flex items-center justify-between px-4 py-3 border-b ${
              darkMode ? 'border-slate-700' : 'border-slate-200'
            }`}>
              <button
                onClick={markAllAsRead}
                disabled={unreadCount === 0}
                className="flex items-center gap-1.5 text-xs font-medium text-emerald-500 hover:text-emerald-400 disabled:opacity-40"
              >
                <CheckCheck size={15} />
                Mark all as read
              </button>

              <button
                onClick={clearAll}
                className="flex items-center gap-1.5 text-xs font-medium text-red-500 hover:text-red-400"
              >
                <Trash2 size={14} />
                Clear all
              </button>
            </div>
          )}

          {/* Notification List */}
          <div className="max-h-[380px] overflow-y-auto">

            {notifications.length > 0 ? (
              notifications.map((notification) => {
                const Icon = getNotificationIcon(
                  notification.type
                )

                const iconColor = getNotificationColor(
                  notification.type
                )

                return (
                  <div
                    key={notification.id}
                    className={`flex gap-3 p-4 border-b transition ${
                      darkMode
                        ? 'border-slate-800 hover:bg-slate-800/70'
                        : 'border-slate-100 hover:bg-slate-50'
                    } ${
                      !notification.read
                        ? darkMode
                          ? 'bg-slate-800/40'
                          : 'bg-emerald-50/50'
                        : ''
                    }`}
                  >

                    {/* Icon */}
                    <div className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${iconColor}`}>
                      <Icon size={19} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">

                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-semibold">
                          {notification.title}
                        </h4>

                        {!notification.read && (
                          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 mt-1.5" />
                        )}
                      </div>

                      <p className={`text-xs leading-5 mt-1 ${mutedText}`}>
                        {notification.message}
                      </p>

                      <div className="flex items-center gap-3 mt-3">

                        {!notification.read && (
                          <button
                            onClick={() => markAsRead(notification.id)}
                            className="flex items-center gap-1 text-xs text-emerald-500 hover:text-emerald-400"
                          >
                            <Check size={13} />
                            Mark read
                          </button>
                        )}

                        <button
                          onClick={() => deleteNotification(notification.id)}
                          className="flex items-center gap-1 text-xs text-red-500 hover:text-red-400"
                        >
                          <X size={13} />
                          Dismiss
                        </button>

                      </div>
                    </div>

                  </div>
                )
              })
            ) : (
              <div className="py-12 px-5 text-center">

                <div className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-3 ${
                  darkMode ? 'bg-slate-800' : 'bg-slate-100'
                }`}>
                  <BellOff size={25} className={mutedText} />
                </div>

                <h4 className="font-semibold text-sm">
                  All caught up!
                </h4>

                <p className={`text-xs mt-2 ${mutedText}`}>
                  You don't have any notifications right now.
                </p>

              </div>
            )}

          </div>

          {/* Footer */}
          <div className={`p-3 text-center border-t ${
            darkMode ? 'border-slate-700' : 'border-slate-200'
          }`}>
            <p className={`text-[11px] ${mutedText}`}>
              Smart Watt Notification Centre
            </p>
          </div>

        </div>
      )}
    </div>
  )
}

export default NotificationCenter
