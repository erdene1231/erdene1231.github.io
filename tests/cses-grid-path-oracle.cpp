#include <array>
#include <iostream>
#include <string>
#include <string_view>
using namespace std;

array<array<bool,9>,9> used{};
constexpr array<int,4> dy{1,-1,0,0}, dx{0,0,-1,1};
constexpr string_view direction="DULR";
string pattern;
int count_paths(int r, int c, int step) {
    if (r==7 && c==1) return step==48;
    if (step==48) return 0;
    // When the current square separates two open portions along opposite
    // directions and both lateral exits are blocked, neither portion can be
    // reached after entering the other.
    if (used[r-1][c] && used[r+1][c] && !used[r][c-1] && !used[r][c+1]) return 0;
    if (used[r][c-1] && used[r][c+1] && !used[r-1][c] && !used[r+1][c]) return 0;
    used[r][c]=true;
    int ways=0;
    for (int d=0;d<4;++d) {
        int rr=r+dy[d], cc=c+dx[d];
        if (!used[rr][cc] && (pattern[step]=='?' || pattern[step]==direction[d]))
            ways+=count_paths(rr,cc,step+1);
    }
    used[r][c]=false;
    return ways;
}
int main() {
    for (int i=0;i<9;++i) used[0][i]=used[8][i]=used[i][0]=used[i][8]=true;
    while (cin>>pattern) {
        if (pattern.size()!=48 || pattern.find_first_not_of("DULR?")!=string::npos) return 2;
        cout<<count_paths(1,1,0)<<'\n';
    }
}
