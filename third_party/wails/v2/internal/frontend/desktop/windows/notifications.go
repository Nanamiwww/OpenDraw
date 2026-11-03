//go:build windows
// +build windows

package windows

// Patched for Structure Studio: desktop notifications are not used by this
// application, and the upstream implementation depends on a module hosted
// outside GitHub. These stubs keep the Frontend interface satisfied.

import (
	"errors"

	"github.com/wailsapp/wails/v2/internal/frontend"
)

var errNotificationsDisabled = errors.New("notifications are disabled in this build")

func (f *Frontend) InitializeNotifications() error                     { return nil }
func (f *Frontend) CleanupNotifications()                               {}
func (f *Frontend) IsNotificationAvailable() bool                       { return false }
func (f *Frontend) RequestNotificationAuthorization() (bool, error)     { return false, nil }
func (f *Frontend) CheckNotificationAuthorization() (bool, error)       { return false, nil }
func (f *Frontend) SendNotification(options frontend.NotificationOptions) error {
	return errNotificationsDisabled
}
func (f *Frontend) SendNotificationWithActions(options frontend.NotificationOptions) error {
	return errNotificationsDisabled
}
func (f *Frontend) RegisterNotificationCategory(category frontend.NotificationCategory) error {
	return nil
}
func (f *Frontend) RemoveNotificationCategory(categoryId string) error { return nil }
func (f *Frontend) RemoveAllPendingNotifications() error               { return nil }
func (f *Frontend) RemovePendingNotification(_ string) error           { return nil }
func (f *Frontend) RemoveAllDeliveredNotifications() error             { return nil }
func (f *Frontend) RemoveDeliveredNotification(_ string) error         { return nil }
func (f *Frontend) RemoveNotification(identifier string) error         { return nil }
func (f *Frontend) OnNotificationResponse(callback func(result frontend.NotificationResult)) {
}
