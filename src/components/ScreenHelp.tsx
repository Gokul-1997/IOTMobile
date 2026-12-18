import React, { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../theme/ThemeProvider';
import { ThemeText as Text } from './ThemeText';
import { Button } from './Button';

const guides = {
  Login: [
    ['Use your work account', 'Enter the email and password your company gave you. The eye shows or hides your password. Tap Sign in to continue.'],
    ['Reset a password', 'Tap Forgot password, enter your account email and select Send reset link. Check your inbox and spam folder. Use the link to choose a new password, then return to Sign in.'],
  ],
  Dashboard: [
    ['Read the shop floor', 'The ring shows the share of machines running. The time badge shows how recently the list refreshed. Pull down to refresh now.'],
    ['Filter by status', 'Running means the machine is working. Idle means it is connected but waiting. Alarm signals a fault. Offline means MEXA has no recent reading. Tap a status to filter, or All to reset.'],
    ['Find a machine', 'Type part of the machine serial number. The × clears your search. Use Cards for shift details or List to compare more machines at once. Your choice stays on this device.'],
    ['Open a machine', 'Utilization measures how much of the shift the machine ran. Tap a card to see details if your role allows it. Scroll or tap Load more machines for the next group.'],
    ['Navigate MEXA', 'Use the tabs below for the tools enabled for your account. Tap your company logo or initials for Profile. The info button explains the current screen.'],
  ],
  MachineDetail: [
    ['Read live values', 'Spindle load measures demand on the spindle motor. Feed rate is tool travel in millimeters per minute. Pull down to refresh readings.'],
    ['Read the timeline', 'The colors mark each machine state during the shift. Offline gaps mean no recent readings. A gap alone does not confirm that production stopped.'],
    ['Compare output', 'Target is planned output. Achieved is recorded output. Parts by hour shows when production changed. OEE combines availability, performance and quality.'],
    ['Check the job', 'Review parts, quality, operator and energy use in kWh. Use the back arrow to return to the machine list.'],
  ],
  Alarms: [
    ['Choose an alarm list', 'Active now shows faults still present, even after review. Cleared means the controller stopped reporting the alarm. Unresolved includes cleared alarms awaiting review. Resolved lists records already dealt with.'],
    ['Check priority and cause', 'Critical only limits the list to critical controller priorities. A category helps locate the affected system. Always check the machine code and original message.'],
    ['Record the outcome', 'After checking the fault, tap Resolve and Confirm resolve or Cancel. Resolving records the action in MEXA. It does not reset the controller or prove that a machine is safe to run.'],
  ],
  Notifications: [
    ['Read an update', 'Look for unread alerts or program results. Tap an unread item to mark it read. Pull down to refresh your inbox.'],
    ['Clear the unread count', 'Mark all as read updates the whole inbox. This leaves alarm resolution and machine state unchanged.'],
  ],
  Assistant: [
    ['Ask a question', 'Review the data sharing notice first. Pick a suggestion or enter a question about a machine and time range. Tap the send arrow.'],
    ['Request a chart', 'Try “Show a bar chart of parts by machine for yesterday”. Supported charts appear in Charts. Verify the units and time range before acting on the answer.'],
    ['Manage the conversation', 'Retry repeats a failed question. Reconnect checks availability. Report flags an incorrect answer. Start a new chat to change topics. Manage AI consent in Profile.'],
  ],
  Charts: [
    ['Create a chart', 'Tap New production chart. Choose the machine, shift, date and metric, then Preview chart. Change data takes you back. Cancel exits without saving.'],
    ['Save and compare', 'Save your custom chart for later. When AI is enabled, ask the assistant for a chart with a specific machine and time range. Generated charts are saved here automatically.'],
    ['Read a chart', 'Edit changes the title, chart type or color. Save changes updates the chart on this device. Remove deletes only the saved chart after confirmation.'],
  ],
  Profile: [
    ['Check your account', 'Verify your name, company and roles. The company picture is shared with coworkers. Only a company admin can replace or remove it.'],
    ['Manage your company logo', 'Choose logo or Change logo opens photos. Review the preview, then save for everyone or cancel. Remove logo restores initials after confirmation.'],
    ['Update your password', 'Change password asks for your current password and the new one twice. Save and sign out ends your session. Cancel discards the entries.'],
    ['Personalize the app', 'System follows your phone settings. Choose Light or Dark for a fixed theme. Choose Cards or List on the Machines tab.'],
    ['Manage your session', 'Use Privacy and support to review your options and AI consent. Sign out and confirm before sharing this device.'],
  ],
} as const;

export type HelpScreen = keyof typeof guides;

export function ScreenHelp({ screen }: { screen: HelpScreen }) {
  const { colors, reduceMotion, radius } = useTheme();
  const [step, setStep] = useState<number | null>(null);
  const scroll = useRef<ScrollView>(null);
  const steps = guides[screen];
  const index = step ?? 0;
  const last = index === steps.length - 1;
  const go = (next: number | null) => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    setStep(next);
  };
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Info and walkthrough" onPress={() => go(0)}
        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.chrome, borderRadius: 22 }}>
        <Ionicons name="information-circle-outline" size={26} color={colors.accent} />
      </Pressable>
      <Modal visible={step !== null} transparent animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={() => go(null)}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: 'rgba(7,14,40,0.64)' }}>
          <View accessibilityViewIsModal style={{ maxWidth: 460, width: '100%', maxHeight: '94%', padding: 18, borderRadius: radius.lg, backgroundColor: colors.surface, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontWeight: '700', color: colors.accent }}>MEXA guide · {index + 1} of {steps.length}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close guide" onPress={() => go(null)}
                style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close" size={24} color={colors.textPrimary} />
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 5 }}>
              {steps.map(([title], i) => <View key={title} style={{ height: 4, borderRadius: 4, flex: 1, backgroundColor: i <= index ? colors.accent : colors.border }} />)}
            </View>
            <ScrollView ref={scroll} style={{ flexShrink: 1 }}>
              <View accessible accessibilityLiveRegion="polite">
                <Text style={{ fontSize: 22, fontWeight: '800', color: colors.textPrimary, marginBottom: 8 }}>{steps[index][0]}</Text>
                <Text style={{ fontSize: 16, lineHeight: 24, color: colors.textSecondary }}>{steps[index][1]}</Text>
              </View>
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
              {index > 0 && <Button label="Back" variant="secondary" onPress={() => go(index - 1)} />}
              <Button label={last ? 'Done' : 'Next'} onPress={() => go(last ? null : index + 1)} />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
