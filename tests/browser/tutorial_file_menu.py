"""Operate original editor controls from Tutorial Studio's File dropdown."""
def click_tutorial_file_action(page, selector):
    menu = page.locator('.ts-file-menu')
    if not menu.evaluate('e => e.open'):
        menu.locator('summary').click()
    menu.locator(selector).click()
