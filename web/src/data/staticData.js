export const BUILTIN_TEMPLATES = [
  {
    key: "dijkstra", category: "图论", title: "Dijkstra 最短路", filename: "dijkstra.cpp",
    complexity: "O((V+E) log V)",
    code: `vector<vector<pair<int,int>>> graph;
vector<long long> dijkstra(int source) {
    const long long INF = 4e18;
    vector<long long> dist(graph.size(), INF);
    priority_queue<pair<long long,int>, vector<pair<long long,int>>, greater<>> pq;
    dist[source] = 0;
    pq.push({0, source});
    while (!pq.empty()) {
        auto [current, u] = pq.top(); pq.pop();
        if (current != dist[u]) continue;
        for (auto [v, weight] : graph[u]) {
            if (dist[v] > current + weight) {
                dist[v] = current + weight;
                pq.push({dist[v], v});
            }
        }
    }
    return dist;
}`,
  },
  {
    key: "dsu", category: "数据结构", title: "并查集", filename: "dsu.cpp", complexity: "O(α(n))",
    code: `struct DSU {
    vector<int> parent, size;
    explicit DSU(int n): parent(n), size(n, 1) {
        iota(parent.begin(), parent.end(), 0);
    }
    int find(int x) { return parent[x] == x ? x : parent[x] = find(parent[x]); }
    bool unite(int a, int b) {
        a = find(a); b = find(b);
        if (a == b) return false;
        if (size[a] < size[b]) swap(a, b);
        parent[b] = a; size[a] += size[b];
        return true;
    }
};`,
  },
  {
    key: "segment_tree", category: "数据结构", title: "线段树（区间和）", filename: "segment_tree.cpp", complexity: "O(log n)",
    code: `struct SegmentTree {
    int n; vector<long long> tree;
    explicit SegmentTree(int size): n(1) {
        while (n < size) n <<= 1;
        tree.assign(n << 1, 0);
    }
    void set_value(int index, long long value) {
        for (tree[index += n] = value; index > 1; index >>= 1)
            tree[index >> 1] = tree[index] + tree[index ^ 1];
    }
    long long query(int left, int right) {
        long long result = 0;
        for (left += n, right += n; left < right; left >>= 1, right >>= 1) {
            if (left & 1) result += tree[left++];
            if (right & 1) result += tree[--right];
        }
        return result;
    }
};`,
  },
  {
    key: "knapsack", category: "动态规划", title: "01 背包", filename: "knapsack_01.cpp", complexity: "O(nW)",
    code: `vector<long long> dp(capacity + 1);
for (int i = 0; i < n; ++i) {
    for (int current = capacity; current >= weight[i]; --current) {
        dp[current] = max(dp[current], dp[current - weight[i]] + value[i]);
    }
}`,
  },
  {
    key: "lis", category: "动态规划", title: "最长上升子序列", filename: "lis.cpp", complexity: "O(n log n)",
    code: `int lis_length(const vector<int>& values) {
    vector<int> tails;
    for (int value : values) {
        auto it = lower_bound(tails.begin(), tails.end(), value);
        if (it == tails.end()) tails.push_back(value);
        else *it = value;
    }
    return (int)tails.size();
}`,
  },
  {
    key: "kmp", category: "字符串", title: "KMP 字符串匹配", filename: "kmp.cpp", complexity: "O(n+m)",
    code: `vector<int> prefix_function(const string& text) {
    vector<int> pi(text.size());
    for (int i = 1; i < (int)text.size(); ++i) {
        int j = pi[i - 1];
        while (j && text[i] != text[j]) j = pi[j - 1];
        if (text[i] == text[j]) ++j;
        pi[i] = j;
    }
    return pi;
}`,
  },
  {
    key: "binary_search", category: "搜索", title: "二分答案", filename: "binary_search_answer.cpp", complexity: "O(log range)",
    code: `long long first_true(long long left, long long right) {
    while (left < right) {
        long long middle = left + (right - left) / 2;
        if (check(middle)) right = middle;
        else left = middle + 1;
    }
    return left;
}`,
  },
  {
    key: "fast_power", category: "数学", title: "快速幂", filename: "fast_power.cpp", complexity: "O(log n)",
    code: `long long power_mod(long long base, long long exponent, long long mod) {
    long long result = 1 % mod;
    for (base %= mod; exponent; exponent >>= 1, base = base * base % mod)
        if (exponent & 1) result = result * base % mod;
    return result;
}`,
  },
];

export const COMMUNITY_PROFILES = [
  { id: "coach_luna", username: "Luna", bio: "专注动态规划与构造题", cf_handle: "LunaCodes", level: "Candidate Master", solved: 846, accent: "#58a9d1" },
  { id: "graph_walker", username: "GraphWalker", bio: "图论爱好者 · ICPC 区域赛选手", cf_handle: "graph_walker", level: "Expert", solved: 623, accent: "#55ad7d" },
  { id: "mint_acmer", username: "Mint", bio: "每天稳定两题，正在补字符串", cf_handle: "mint_acmer", level: "Specialist", solved: 388, accent: "#8b7ed8" },
  { id: "algorithm_cat", username: "算法猫", bio: "数学 / 数论 / 组合计数", cf_handle: "algorithm_cat", level: "Expert", solved: 574, accent: "#d59b48" },
  { id: "night_coder", username: "NightCoder", bio: "目标：今年拿下区域赛银牌", cf_handle: "night_coder", level: "Pupil", solved: 219, accent: "#d27c8d" },
  { id: "zero_one", username: "ZeroOne", bio: "数据结构学习中，欢迎互相督促", cf_handle: "zero_one", level: "Specialist", solved: 341, accent: "#4faeb0" },
];

export const CORE_TAGS = [
  ["dp", "动态规划"], ["graphs", "图论"], ["math", "数学"], ["greedy", "贪心"],
  ["strings", "字符串"], ["data structures", "数据结构"], ["binary search", "二分"],
];

export const RECOMMENDATIONS = {
  dp: [["455A", "Boredom", 1500], ["189A", "Cut Ribbon", 1300]],
  graphs: [["20C", "Dijkstra?", 1900], ["580C", "Kefa and Park", 1500]],
  math: [["230B", "T-primes", 1300], ["1352C", "K-th Not Divisible by n", 1200]],
  greedy: [["160A", "Twins", 900], ["545D", "Queue", 1300]],
  strings: [["118A", "String Task", 1000], ["126B", "Password", 1700]],
  "data structures": [["339D", "Xenia and Bit Operations", 1700], ["276C", "Little Girl and Maximum Sum", 1500]],
  "binary search": [["474B", "Worms", 1200], ["1201C", "Maximum Median", 1400]],
};

