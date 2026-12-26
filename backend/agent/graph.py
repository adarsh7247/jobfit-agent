# Connects the agent steps in order using LangGraph.

from langgraph.graph import END, START, StateGraph

from agent.nodes import (
    improver_node,
    interview_questions_node,
    jd_reader_node,
    matcher_node,
    rag_retriever_node,
    resume_reader_node,
)
from agent.state import JobFitState


def build_graph():
    builder = StateGraph(JobFitState)

    builder.add_node("resume_reader", resume_reader_node)
    builder.add_node("jd_reader", jd_reader_node)
    builder.add_node("matcher", matcher_node)
    builder.add_node("rag_retriever", rag_retriever_node)
    builder.add_node("improver", improver_node)
    builder.add_node("interview_questions", interview_questions_node)

    builder.add_edge(START, "resume_reader")
    builder.add_edge("resume_reader", "jd_reader")
    builder.add_edge("jd_reader", "matcher")
    builder.add_edge("matcher", "rag_retriever")
    builder.add_edge("rag_retriever", "improver")
    builder.add_edge("improver", "interview_questions")
    builder.add_edge("interview_questions", END)

    return builder.compile()