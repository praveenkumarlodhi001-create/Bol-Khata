# v1.24.0 — Menu instead of long Profile page

- Bottom tab "Profile" is now **Menu (मेनू)**. It is a clean list; each item opens its own page with a Back arrow (hardware Back works too).
- Menu groups: My account (my info, mobile, password, **shopkeeper ⇄ customer switch**), My shop (shop details, business type, UPI/QR, items, reminders), App settings (language, theme), Security & backup, Help, version and logout.
- **First login setup** (`FirstSetupScreen`): after login the user is asked language and shopkeeper/customer once (flag `vk_setup_<userId>` in AsyncStorage). Existing users see it once after updating. Both can be changed later from Menu.
- The old `RoleChoiceScreen` is no longer used in the flow (file kept).
