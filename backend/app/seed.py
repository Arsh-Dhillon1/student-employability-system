from app.core.auth import hash_password
from app.core.database import Base, SessionLocal, engine, ensure_user_role_column
from app.models import User, Student, Company, Question, RoadmapStep

SAMPLE_COMPANIES = [
    ("Amazon", "amazon", "a", "amazon", "Product", "SDE Intern", 5),
    ("Microsoft", "microsoft", "M", "microsoft", "Product", "Software Engineer", 4),
    ("Google", "google", "G", "google", "Product", "SWE Intern", 5),
    ("Adobe", "adobe", "A", "adobe", "Product", "MTS Intern", 4),
    ("Accenture", "accenture", "A", "accenture", "Service", "ASE", 3),
    ("NVIDIA", "nvidia", "N", "nvidia", "Product", "Hardware Engineer", 4),
]

SAMPLE_QUESTIONS = [
    (
        "Data Structures",
        "Which data structure is best suited for checking whether a value has been seen before in constant average time?",
        "Linked list",
        "Hash set",
        "Unbalanced binary tree",
        "Queue",
        1,
        "A hash set provides average O(1) membership checks.",
    ),
    (
        "Data Structures",
        "Which data structure follows the Last-In, First-Out (LIFO) principle?",
        "Queue",
        "Heap",
        "Stack",
        "Graph",
        2,
        "A stack pushes and pops elements from the same end (LIFO).",
    ),
    (
        "Data Structures",
        "What is the worst-case time complexity to insert an element at the head of a singly linked list?",
        "O(1)",
        "O(log n)",
        "O(n)",
        "O(n log n)",
        0,
        "Updating the head pointer takes constant O(1) time.",
    ),
    (
        "Algorithms",
        "What is the time complexity of binary search on a sorted array?",
        "O(1)",
        "O(log n)",
        "O(n)",
        "O(n log n)",
        1,
        "Each comparison halves the remaining search interval.",
    ),
    (
        "Algorithms",
        "Which sorting algorithm has O(n log n) worst-case time complexity?",
        "Bubble sort",
        "Insertion sort",
        "Merge sort",
        "Selection sort",
        2,
        "Merge sort always divides the array in half and merges in O(n) time.",
    ),
    (
        "Algorithms",
        "Which technique solves overlapping subproblems by storing intermediate results?",
        "Greedy choice",
        "Dynamic programming",
        "Backtracking",
        "Linear probing",
        1,
        "Dynamic programming caches subproblem answers via memoization or tabulation.",
    ),
    (
        "Operating Systems",
        "Which operating-system mechanism allows a process to wait until an event occurs without wasting CPU?",
        "Busy waiting",
        "Blocking",
        "Compilation",
        "Fragmentation",
        1,
        "A blocked process yields the CPU until the event it needs is ready.",
    ),
    (
        "Operating Systems",
        "What is a deadlock in an operating system?",
        "A CPU overheating issue",
        "A fast context switch",
        "Processes waiting forever for resources held by each other",
        "A disk formatting error",
        2,
        "Deadlock occurs when a cycle of processes wait for each other's resources.",
    ),
    (
        "Operating Systems",
        "Which scheduling algorithm assigns each process a fixed time quantum in turn?",
        "Round Robin",
        "First-Come First-Served",
        "Shortest Job First",
        "LIFO",
        0,
        "Round Robin cycles through ready processes using a fixed time slice.",
    ),
    (
        "DBMS",
        "Which SQL clause filters rows before grouping is applied?",
        "HAVING",
        "WHERE",
        "ORDER BY",
        "GROUP BY",
        1,
        "WHERE filters individual rows; HAVING filters grouped results.",
    ),
    (
        "DBMS",
        "What does the 'A' in ACID properties stand for?",
        "Availability",
        "Association",
        "Atomicity",
        "Authentication",
        2,
        "Atomicity guarantees a transaction runs completely or not at all.",
    ),
    (
        "DBMS",
        "Which key uniquely identifies each row in a relational database table?",
        "Foreign key",
        "Primary key",
        "Composite index",
        "View key",
        1,
        "A primary key must be unique and non-null for every row.",
    ),
    (
        "System Design",
        "What is the main role of a load balancer?",
        "Encrypt passwords in a database",
        "Distribute incoming traffic across multiple servers",
        "Compile frontend assets",
        "Replace DNS servers",
        1,
        "Load balancers spread requests across healthy backend instances.",
    ),
    (
        "System Design",
        "Why do systems use a cache like Redis in front of a database?",
        "To store permanent legal backups",
        "To reduce latency and database read load for frequent data",
        "To replace HTTP with FTP",
        "To prevent SQL syntax errors",
        1,
        "In-memory caches serve hot reads much faster than disk-backed databases.",
    ),
    (
        "System Design",
        "What is horizontal scaling?",
        "Adding more RAM to one server",
        "Adding more server machines to handle load",
        "Increasing monitor width",
        "Compressing CSS files",
        1,
        "Horizontal scaling adds more nodes rather than upgrading a single machine.",
    ),
    (
        "Aptitude",
        "If a train travels 120 km in 2 hours, what is its average speed?",
        "40 km/h",
        "50 km/h",
        "60 km/h",
        "80 km/h",
        2,
        "Average speed = total distance / total time = 120 / 2 = 60 km/h.",
    ),
    (
        "Aptitude",
        "What is 25% of 240?",
        "48",
        "60",
        "72",
        "80",
        1,
        "25% is one-fourth, and 240 / 4 = 60.",
    ),
    (
        "Aptitude",
        "Find the next number in the sequence: 2, 6, 12, 20, 30, ...",
        "38",
        "40",
        "42",
        "44",
        2,
        "Differences increase by 2 each step (+4, +6, +8, +10, +12 -> 42).",
    ),
]

DEFAULT_ROADMAP_STEPS = [
    (0, "Pick a few target companies"),
    (1, "Review the fundamentals"),
    (2, "Practise with feedback"),
    (3, "Reflect and prepare for interviews"),
]


def seed_all(db):
    for name, slug, logo, cls, industry, role, rounds in SAMPLE_COMPANIES:
        if not db.query(Company).filter(Company.slug == slug).first():
            db.add(
                Company(
                    name=name,
                    slug=slug,
                    logo=logo,
                    class_name=cls,
                    industry=industry,
                    role=role,
                    rounds=rounds,
                )
            )

    if db.query(Question).count() == 0:
        for topic, prompt, a, b, c, d, correct_idx, explanation in SAMPLE_QUESTIONS:
            db.add(
                Question(
                    topic=topic,
                    prompt=prompt,
                    option_a=a,
                    option_b=b,
                    option_c=c,
                    option_d=d,
                    correct_index=correct_idx,
                    explanation=explanation,
                )
            )

    demo_user = db.query(User).filter(User.email == "abhishek@example.com").first()
    if not demo_user:
        demo_user = User(
            full_name="Abhishek Kumar",
            email="abhishek@example.com",
            password_hash=hash_password("password123"),
            branch="Computer Science",
            graduation_year=2027,
            role="student",
        )
        db.add(demo_user)
        db.flush()

    admin_user = db.query(User).filter(User.email == "admin@example.com").first()
    if not admin_user:
        admin_user = User(
            full_name="Placement Admin",
            email="admin@example.com",
            password_hash=hash_password("admin1234"),
            branch="Placement Cell",
            graduation_year=2026,
            role="admin",
        )
        db.add(admin_user)
        db.flush()

    for index, title in DEFAULT_ROADMAP_STEPS:
        if not db.query(RoadmapStep).filter(
            RoadmapStep.user_id == demo_user.id,
            RoadmapStep.step_index == index,
        ).first():
            db.add(RoadmapStep(user_id=demo_user.id, step_index=index, title=title, completed=False))

    if db.query(Student).count() == 0:
        db.add(
            Student(
                full_name="Abhishek Kumar",
                email="abhishek@example.com",
                branch="Computer Science",
                graduation_year=2027,
            )
        )

    db.commit()


if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    ensure_user_role_column()
    db = SessionLocal()
    try:
        seed_all(db)
        print("Seeded companies, questions, roadmap steps, and default users!")
    finally:
        db.close()
