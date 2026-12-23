type Action = { text?: string; style?: string; onPress?: () => void };

export const Alert = {
  alert(title: string, message?: string, actions?: Action[]) {
    const buttons = actions ?? [];
    const confirmAction = buttons.find((action) => action.style !== 'cancel');
    if (buttons.length < 2) {
      window.alert([title, message].filter(Boolean).join('\n\n'));
      confirmAction?.onPress?.();
    } else if (window.confirm([title, message].filter(Boolean).join('\n\n'))) {
      confirmAction?.onPress?.();
    }
  },
};
