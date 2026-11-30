"""Navigate visible Graph Studio disclosure controls in browser regressions."""

def expand(scope, selector):
    group=scope.locator(selector)
    if group.get_attribute('open') is None:
        group.locator(':scope > summary').click()


def layout(scope):
    expand(scope,'.gs-layout-menu')


def advanced(scope,kind):
    expand(scope,f'details[data-properties="{kind}"]')


def inspector(scope):
    if not scope.locator('.gs-inspector').is_visible():
        scope.locator('.gs-inspector-toggle').click()


def board(scope):
    inspector(scope)
    control=scope.locator('.gs-board-options')
    if control.is_visible():
        control.click()


def workspace_popup(page, action):
    """Open a CP input's independent browser workspace through a real click."""
    with page.context.expect_page() as popup:
        action.click()
    child=popup.value
    child.wait_for_url('**/graph-studio.html?workspace=*')
    child.locator('.gs-canvas').wait_for(state='visible')
    assert child.evaluate('window.opener===null')
    return child
