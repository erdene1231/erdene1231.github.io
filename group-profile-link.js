export function groupProfileLink(id, name, username) {
    const hasProfile = typeof id === 'string' && id.length > 0;
    const identity = document.createElement(hasProfile ? 'a' : 'span');
    identity.className = 'group-profile-identity';
    identity.setAttribute('data-site-no-translate', '');
    if (hasProfile) identity.href = '#profile/' + encodeURIComponent(id);

    const handle = username ? '@' + username : '';
    if (name && name !== username) {
        const label = document.createElement('span');
        label.className = 'group-profile-name';
        label.textContent = name;
        identity.append(label);
    }
    if (handle) {
        const account = document.createElement('small');
        account.className = 'group-profile-username';
        account.textContent = handle;
        identity.append(account);
    }
    return identity;
}
